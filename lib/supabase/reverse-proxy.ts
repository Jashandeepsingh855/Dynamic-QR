import {
  buildSupabaseProxyTargetUrl,
  getSupabaseUpstreamUrl,
} from "./config";

const PROXY_TIMEOUT_MS = 25_000;

const STRIP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "content-length",
  "accept-encoding",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
  "cf-ew-via",
  "cf-worker",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
  "x-real-ip",
]);

const STRIP_RESPONSE_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "content-encoding",
  "content-length",
]);

/**
 * Reverse-proxy any `/supabase/*` request to the Supabase upstream origin,
 * preserving HTTP method, query string, headers, and body.
 */
export async function proxySupabaseRequest(
  request: Request
): Promise<Response> {
  const upstreamOrigin = getSupabaseUpstreamUrl();
  const incomingUrl = new URL(request.url);
  const targetUrl = buildSupabaseProxyTargetUrl(request.url, upstreamOrigin);

  // Guard against accidental self-proxying if upstream equals current host
  if (
    targetUrl.origin === incomingUrl.origin &&
    (targetUrl.pathname === "/supabase" ||
      targetUrl.pathname.startsWith("/supabase/"))
  ) {
    return Response.json(
      { error: "Supabase proxy upstream loop detected." },
      { status: 508 }
    );
  }

  const forwardHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST_HEADERS.has(key.toLowerCase())) {
      forwardHeaders.set(key, value);
    }
  });

  const method = request.method.toUpperCase();
  let body: ArrayBuffer | undefined;
  if (method !== "GET" && method !== "HEAD") {
    try {
      const buf = await request.arrayBuffer();
      if (buf.byteLength > 0) {
        body = buf;
      }
    } catch {
      body = undefined;
    }
  }

  try {
    const upstreamResponse = await fetch(targetUrl.toString(), {
      method,
      headers: forwardHeaders,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(PROXY_TIMEOUT_MS),
    });

    const responseHeaders = new Headers();
    upstreamResponse.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (STRIP_RESPONSE_HEADERS.has(lower) || lower === "set-cookie") {
        return;
      }
      if (lower === "location" && value.startsWith(upstreamOrigin)) {
        const suffix = value.slice(upstreamOrigin.length);
        responseHeaders.set(
          key,
          `${incomingUrl.origin}/supabase${
            suffix.startsWith("/") ? suffix : `/${suffix}`
          }`
        );
        return;
      }
      responseHeaders.set(key, value);
    });

    const getSetCookie = (
      upstreamResponse.headers as Headers & { getSetCookie?: () => string[] }
    ).getSetCookie;
    if (typeof getSetCookie === "function") {
      for (const cookie of getSetCookie.call(upstreamResponse.headers)) {
        responseHeaders.append("set-cookie", cookie);
      }
    } else {
      const singleSetCookie = upstreamResponse.headers.get("set-cookie");
      if (singleSetCookie) {
        responseHeaders.append("set-cookie", singleSetCookie);
      }
    }

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error("[supabase-proxy] Upstream fetch failed:", err);
    return Response.json(
      { error: "Supabase upstream request failed." },
      { status: 502 }
    );
  }
}
