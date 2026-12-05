export const DEFAULT_SUPABASE_UPSTREAM_URL =
  "https://azofzwtwsnrhutjitjdt.supabase.co";

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  storageKey: string;
}

function cleanEnvValue(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/^["']|["']$/g, "");
}

function parseHttpUrl(raw: string): URL | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isRelativeProxyPath(raw: string): boolean {
  return raw === "/supabase" || raw.startsWith("/supabase/");
}

function isProxyPathname(parsed: URL): boolean {
  return (
    parsed.pathname === "/supabase" || parsed.pathname.startsWith("/supabase/")
  );
}

/**
 * Derive a deterministic Supabase auth cookie name (`sb-<project-ref>-auth-token`)
 * from the upstream project URL so browser (`${origin}/supabase`) and server
 * (`*.supabase.co`) always read/write the exact same cookie key.
 */
export function getSupabaseStorageKey(upstreamUrl: string): string {
  const parsed = parseHttpUrl(upstreamUrl);
  const projectRef = parsed?.hostname.split(".")[0]?.trim();
  return projectRef ? `sb-${projectRef}-auth-token` : "sb-supabase-auth-token";
}

/**
 * Resolve the direct Supabase upstream origin for server requests & the /supabase/* proxy.
 * Ignores relative `/supabase` or self-referential proxy URLs so the proxy never loops.
 */
export function getSupabaseUpstreamUrl(): string {
  const explicitUpstream = parseHttpUrl(
    cleanEnvValue(process.env.SUPABASE_UPSTREAM_URL)
  );
  if (explicitUpstream && !isProxyPathname(explicitUpstream)) {
    return explicitUpstream.origin;
  }

  const publicUrl = parseHttpUrl(
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL)
  );
  if (publicUrl && !isProxyPathname(publicUrl)) {
    return publicUrl.origin;
  }

  return DEFAULT_SUPABASE_UPSTREAM_URL;
}

/**
 * Safely parse server-side Supabase config (always resolves to direct upstream URL).
 * Supports `NEXT_PUBLIC_SUPABASE_URL=/supabase`, `https://<host>/supabase`, or `https://<ref>.supabase.co`.
 * Returns null if env vars are missing/invalid so unconfigured environments degrade cleanly.
 */
export function getSupabaseEnvConfig(): SupabaseEnvConfig | null {
  const rawUrl = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!rawUrl || !anonKey) {
    return null;
  }

  let upstreamUrl: string;
  if (isRelativeProxyPath(rawUrl)) {
    upstreamUrl = getSupabaseUpstreamUrl();
  } else {
    const parsedPublicUrl = parseHttpUrl(rawUrl);
    if (!parsedPublicUrl) {
      return null;
    }
    upstreamUrl = isProxyPathname(parsedPublicUrl)
      ? getSupabaseUpstreamUrl()
      : parsedPublicUrl.origin;
  }

  return {
    url: upstreamUrl,
    anonKey,
    storageKey: getSupabaseStorageKey(upstreamUrl),
  };
}

/**
 * Resolve browser-facing Supabase URL using `${origin}/supabase` when proxy mode is active
 * (default whenever Supabase is configured, unless NEXT_PUBLIC_SUPABASE_USE_PROXY="false").
 */
export function getSupabaseBrowserConfig(): SupabaseEnvConfig | null {
  const base = getSupabaseEnvConfig();
  if (!base) {
    return null;
  }

  const rawPublicUrl = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const forcedProxyByUrl = isRelativeProxyPath(rawPublicUrl) || Boolean(
    parseHttpUrl(rawPublicUrl) && isProxyPathname(parseHttpUrl(rawPublicUrl)!)
  );

  const proxyDisabled =
    !forcedProxyByUrl &&
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_USE_PROXY).toLowerCase() ===
      "false";

  if (proxyDisabled) {
    return base;
  }

  const rawSiteUrl = parseHttpUrl(
    cleanEnvValue(process.env.NEXT_PUBLIC_SITE_URL)
  );

  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin.replace(/\/+$/, "")
      : rawSiteUrl
      ? rawSiteUrl.origin
      : null;

  return {
    url: origin ? `${origin}/supabase` : base.url,
    anonKey: base.anonKey,
    storageKey: base.storageKey,
  };
}

/** Build the upstream target URL for an incoming `/supabase/*` request without duplicate `/supabase` segments. */
export function buildSupabaseProxyTargetUrl(
  requestUrl: string,
  upstreamOrigin = getSupabaseUpstreamUrl()
): URL {
  const incoming = new URL(requestUrl);
  const cleanUpstream = parseHttpUrl(upstreamOrigin)?.origin ?? DEFAULT_SUPABASE_UPSTREAM_URL;
  const subPath =
    incoming.pathname.replace(/^(?:\/supabase)+(?=\/|$)/, "") || "/";
  const normalizedPath = subPath.startsWith("/") ? subPath : `/${subPath}`;
  return new URL(`${cleanUpstream}${normalizedPath}${incoming.search}`);
}
