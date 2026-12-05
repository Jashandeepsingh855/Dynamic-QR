import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnvConfig } from "./config";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/cards",
  "/menus",
  "/bills",
  "/tracker",
  "/settings",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  const isAuthAwarePath =
    isProtectedPath(pathname) || pathname === "/" || pathname === "/login";

  // Public standee routes (e.g. /ajaypoonia) and static paths don't require auth calls
  if (!isAuthAwarePath) {
    return supabaseResponse;
  }

  const config = getSupabaseEnvConfig();
  if (!config) {
    if (isProtectedPath(pathname) || pathname === "/") {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  try {
    const supabase = createServerClient(config.url, config.anonKey, {
      cookieOptions: {
        name: config.storageKey,
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    });

    // Verify JWT claims locally via cached JWKS (<1ms) instead of a blocking network call.
    const { data, error } = await supabase.auth.getClaims();
    const isAuthenticated = !error && Boolean(data?.claims?.sub);

    if (!isAuthenticated && (isProtectedPath(pathname) || pathname === "/")) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      return NextResponse.redirect(loginUrl);
    }

    if (isAuthenticated && (pathname === "/login" || pathname === "/")) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = "/dashboard";
      return NextResponse.redirect(dashboardUrl);
    }

    return supabaseResponse;
  } catch (err) {
    console.error("[supabase/proxy] Session check failed cleanly:", err);
    return NextResponse.next({ request });
  }
}
