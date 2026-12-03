import { NextResponse } from "next/server";
import { normalizeDestinationUrl } from "@/lib/cards";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  PASSTHROUGH_FALLBACK_MESSAGE,
  extractCidFromUrl,
  extractMapsPreviewPlaceUrl,
  extractPlaceIdFromHtml,
  extractPlaceIdFromUrl,
  isAllowedGoogleFetchHost,
  isShortGoogleMapsUrl,
  resolveReviewLinkFromData,
} from "@/lib/review-link";

const MAX_HTML_SCAN_BYTES = 1_500_000;
const RESOLVER_UA = "TapReviewLinkResolver/1.0";

/**
 * Expand Google short URLs (`maps.app.goo.gl`, `goo.gl`, `g.page`) cleanly.
 * Note: Desktop Chrome UAs trigger a Firebase Dynamic Links HTML interstitial on
 * `maps.app.goo.gl` instead of a 302 Location redirect, so we use a minimal UA
 * and validate every redirect hop against our Google host allowlist.
 */
async function expandGoogleRedirectChain(startUrl: string): Promise<string> {
  let currentUrl = startUrl;

  for (let hop = 0; hop < 6; hop++) {
    const res = await fetch(currentUrl, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
      headers: {
        "User-Agent": RESOLVER_UA,
        Accept: "*/*",
      },
    });

    if (res.status < 300 || res.status >= 400) {
      break;
    }

    const location = res.headers.get("location");
    if (!location) break;

    let nextParsed: URL;
    try {
      nextParsed = new URL(location, currentUrl);
    } catch {
      break;
    }

    if (
      (nextParsed.protocol !== "http:" && nextParsed.protocol !== "https:") ||
      !isAllowedGoogleFetchHost(nextParsed.hostname)
    ) {
      break;
    }

    currentUrl = nextParsed.toString();
  }

  return currentUrl;
}

export async function POST(request: Request) {
  try {
    if (isSupabaseServerConfigured()) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const body = (await request.json().catch(() => null)) as {
      url?: unknown;
    } | null;

    if (!body || typeof body.url !== "string" || !body.url.trim()) {
      return NextResponse.json(
        { error: "Request body must include a valid { url } string." },
        { status: 400 }
      );
    }

    const normalizedUrl = normalizeDestinationUrl(body.url);
    if (!normalizedUrl) {
      return NextResponse.json(
        { error: "Please enter a valid http:// or https:// URL." },
        { status: 400 }
      );
    }

    // Fast-path if the Place ID is already directly in the pasted URL
    const directPlaceId = extractPlaceIdFromUrl(normalizedUrl);
    if (directPlaceId) {
      return NextResponse.json({
        ok: true,
        type: "writereview",
        placeId: directPlaceId,
        reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
          directPlaceId
        )}`,
      });
    }

    const parsedInput = new URL(normalizedUrl);
    const shouldFetchOnServer =
      isShortGoogleMapsUrl(normalizedUrl) ||
      (isAllowedGoogleFetchHost(parsedInput.hostname) &&
        (parsedInput.pathname.toLowerCase().includes("/maps") ||
          parsedInput.hostname.toLowerCase() === "g.page"));

    if (!shouldFetchOnServer) {
      return NextResponse.json(resolveReviewLinkFromData(normalizedUrl));
    }

    let expandedUrl = normalizedUrl;
    let html = "";

    try {
      expandedUrl = await expandGoogleRedirectChain(normalizedUrl);

      // 1) Check expanded URL params or !1sChIJ... before fetching HTML
      const expandedPlaceId = extractPlaceIdFromUrl(expandedUrl);
      if (expandedPlaceId) {
        return NextResponse.json({
          ok: true,
          type: "writereview",
          placeId: expandedPlaceId,
          reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
            expandedPlaceId
          )}`,
        });
      }

      // 2) Fetch the expanded Google Maps page HTML
      const pageRes = await fetch(expandedUrl, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
        headers: {
          "Accept-Language": "en-US,en;q=0.9",
        },
      });

      if (pageRes.url) {
        try {
          const finalParsed = new URL(pageRes.url);
          if (
            (finalParsed.protocol === "http:" ||
              finalParsed.protocol === "https:") &&
            isAllowedGoogleFetchHost(finalParsed.hostname)
          ) {
            expandedUrl = pageRes.url;
          }
        } catch {
          // Keep expandedUrl if response URL is unparseable
        }
      }

      const contentType = pageRes.headers.get("content-type") ?? "";
      if (
        contentType.includes("text/html") ||
        contentType.includes("text/plain") ||
        !contentType
      ) {
        html = (await pageRes.text()).slice(0, MAX_HTML_SCAN_BYTES);
      }

      // 3) Check HTML body directly for ChIJ...
      const htmlPlaceId = extractPlaceIdFromHtml(html);
      if (htmlPlaceId) {
        return NextResponse.json({
          ok: true,
          type: "writereview",
          placeId: htmlPlaceId,
          reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
            htmlPlaceId
          )}`,
        });
      }

      // 4) Google Maps SSR embeds /maps/preview/place?... JSON which contains the canonical ChIJ Place ID
      const previewUrl = extractMapsPreviewPlaceUrl(html);
      if (previewUrl) {
        const previewRes = await fetch(previewUrl, {
          method: "GET",
          redirect: "follow",
          signal: AbortSignal.timeout(6000),
        });
        const previewText = (await previewRes.text()).slice(0, MAX_HTML_SCAN_BYTES);
        const previewPlaceId = extractPlaceIdFromHtml(previewText);
        if (previewPlaceId) {
          return NextResponse.json({
            ok: true,
            type: "writereview",
            placeId: previewPlaceId,
            reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
              previewPlaceId
            )}`,
          });
        }
      }
    } catch {
      // Fallback cleanly to CID/passthrough extraction on expandedUrl / normalizedUrl
      return NextResponse.json(resolveReviewLinkFromData(expandedUrl));
    }

    // 5) Fallback to hex CID conversion if ChIJ could not be resolved
    const cid = extractCidFromUrl(expandedUrl) ?? extractCidFromUrl(normalizedUrl);
    if (cid) {
      return NextResponse.json({
        ok: true,
        type: "cid",
        cid,
        reviewUrl: `https://maps.google.com/?cid=${cid}`,
      });
    }

    return NextResponse.json({
      ok: false,
      type: "passthrough",
      reviewUrl: expandedUrl,
      message: PASSTHROUGH_FALLBACK_MESSAGE,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to resolve review link." },
      { status: 500 }
    );
  }
}
