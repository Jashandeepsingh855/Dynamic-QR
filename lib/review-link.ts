export type ReviewLinkResolution =
  | { ok: true; type: "writereview"; placeId: string; reviewUrl: string }
  | { ok: true; type: "cid"; cid: string; reviewUrl: string }
  | {
      ok: false;
      type: "passthrough";
      reviewUrl: string;
      message: string;
    };

export const PASSTHROUGH_FALLBACK_MESSAGE =
  "Could not extract Place ID automatically; kept original Maps link.";

const SHORT_GOOGLE_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);

/** Restrict server-side fetches strictly to known Google Maps / short-link hosts (SSRF guard). */
export function isAllowedGoogleFetchHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (SHORT_GOOGLE_HOSTS.has(host) || host === "g.page" || host === "search.google.com") {
    return true;
  }
  if (/^maps\.google\.[a-z.]{2,}$/i.test(host)) {
    return true;
  }
  if (/^(www\.)?google\.[a-z.]{2,}$/i.test(host)) {
    return true;
  }
  return false;
}

/** Check if a URL is a Google Maps short link (`maps.app.goo.gl` or `goo.gl`). */
export function isShortGoogleMapsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      SHORT_GOOGLE_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

/** Check whether a URL typed/pasted by the user looks like a Google Maps link that should auto-resolve. */
export function shouldAutoResolveReviewLink(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (SHORT_GOOGLE_HOSTS.has(host) || host === "g.page" || host === "search.google.com") {
      return true;
    }
    if (/^maps\.google\.[a-z.]{2,}$/i.test(host)) return true;
    if (/^(www\.)?google\.[a-z.]{2,}$/i.test(host)) {
      return (
        parsed.pathname.toLowerCase().includes("/maps") ||
        /[?&](placeid|place_id|query_place_id|cid|ftid)=/i.test(parsed.search) ||
        /!1s(ChIJ|0x)/i.test(candidate)
      );
    }
    return false;
  } catch {
    return false;
  }
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Extract `ChIJ...` Place ID from query params or `!1sChIJ...` path segments. */
export function extractPlaceIdFromUrl(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    for (const [key, val] of parsed.searchParams.entries()) {
      const k = key.toLowerCase();
      if (k === "placeid" || k === "place_id" || k === "query_place_id") {
        const clean = val.trim();
        if (/^ChIJ[A-Za-z0-9_-]{10,}$/.test(clean)) {
          return clean;
        }
      }
    }
  } catch {
    // Fall through to pattern scan
  }

  const candidates = [urlStr, safeDecode(urlStr)];
  for (const text of candidates) {
    const match = text.match(/!1s(ChIJ[A-Za-z0-9_-]+)/);
    if (match?.[1]) {
      return match[1];
    }
  }

  return null;
}

/** Extract `ChIJ...` Place ID from fetched Google Maps HTML content. */
export function extractPlaceIdFromHtml(html: string): string | null {
  if (!html) return null;
  const match = html.match(/ChIJ[A-Za-z0-9_-]{20,}/);
  return match?.[0] ?? null;
}

/** Extract the internal Google Maps `/maps/preview/place?...` JSON endpoint embedded in SSR HTML. */
export function extractMapsPreviewPlaceUrl(html: string): string | null {
  if (!html) return null;
  const match = html.match(/\/maps\/preview\/place\?[^"\\<\s]+/);
  if (!match?.[0]) return null;
  const decoded = match[0]
    .replace(/&amp;/g, "&")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u003d/gi, "=");
  try {
    const parsed = new URL(decoded, "https://www.google.com");
    if (
      parsed.hostname !== "www.google.com" ||
      parsed.pathname !== "/maps/preview/place"
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Extract `!1s0x...:0x...` hex pair and convert the second hex value to decimal CID using BigInt. */
export function extractCidFromUrl(urlStr: string): string | null {
  const candidates = [urlStr, safeDecode(urlStr)];
  for (const text of candidates) {
    const match = text.match(/!1s0x[0-9a-fA-F]+:(0x[0-9a-fA-F]+)/);
    if (match?.[1]) {
      try {
        return BigInt(match[1]).toString(10);
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Resolve direct Google Write-a-Review URL or CID fallback from expanded URL + optional HTML. */
export function resolveReviewLinkFromData(
  fullUrl: string,
  html?: string
): ReviewLinkResolution {
  const placeIdFromUrl = extractPlaceIdFromUrl(fullUrl);
  if (placeIdFromUrl) {
    return {
      ok: true,
      type: "writereview",
      placeId: placeIdFromUrl,
      reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
        placeIdFromUrl
      )}`,
    };
  }

  if (html) {
    const placeIdFromHtml = extractPlaceIdFromHtml(html);
    if (placeIdFromHtml) {
      return {
        ok: true,
        type: "writereview",
        placeId: placeIdFromHtml,
        reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
          placeIdFromHtml
        )}`,
      };
    }
  }

  const cid = extractCidFromUrl(fullUrl);
  if (cid) {
    return {
      ok: true,
      type: "cid",
      cid,
      reviewUrl: `https://maps.google.com/?cid=${cid}`,
    };
  }

  return {
    ok: false,
    type: "passthrough",
    reviewUrl: fullUrl,
    message: PASSTHROUGH_FALLBACK_MESSAGE,
  };
}
