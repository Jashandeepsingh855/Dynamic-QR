import { NextResponse } from "next/server";
import { normalizeDestinationUrl } from "@/lib/cards";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  extractCidFromUrl,
  extractPlaceIdFromHtml,
  extractPlaceIdFromUrl,
  isAllowedGoogleFetchHost,
  isShortGoogleMapsUrl,
  resolveReviewLinkFromData,
} from "@/lib/review-link";

const MAX_HTML_SCAN_BYTES = 1_500_000;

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
      const response = await fetch(normalizedUrl, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });

      if (response.url) {
        try {
          const finalParsed = new URL(response.url);
          if (
            (finalParsed.protocol === "http:" ||
              finalParsed.protocol === "https:") &&
            isAllowedGoogleFetchHost(finalParsed.hostname)
          ) {
            expandedUrl = response.url;
          }
        } catch {
          // Keep normalizedUrl if response.url cannot be parsed
        }
      }

      // Check expanded URL first (before scanning HTML)
      const expandedPlaceId = extractPlaceIdFromUrl(expandedUrl);
      if (expandedPlaceId) {
        return NextResponse.json({
          type: "writereview",
          placeId: expandedPlaceId,
          reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
            expandedPlaceId
          )}`,
        });
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("text/html") || contentType.includes("text/plain") || !contentType) {
        html = (await response.text()).slice(0, MAX_HTML_SCAN_BYTES);
      }
    } catch {
      // Fallback safely to URL-only CID/passthrough check if network/timeout fails
      return NextResponse.json(resolveReviewLinkFromData(normalizedUrl));
    }

    const htmlPlaceId = extractPlaceIdFromHtml(html);
    if (htmlPlaceId) {
      return NextResponse.json({
        type: "writereview",
        placeId: htmlPlaceId,
        reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
          htmlPlaceId
        )}`,
      });
    }

    const cid = extractCidFromUrl(expandedUrl) ?? extractCidFromUrl(normalizedUrl);
    if (cid) {
      return NextResponse.json({
        type: "cid",
        cid,
        reviewUrl: `https://maps.google.com/?cid=${cid}`,
      });
    }

    return NextResponse.json({
      type: "passthrough",
      reviewUrl: expandedUrl,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to resolve review link." },
      { status: 500 }
    );
  }
}
