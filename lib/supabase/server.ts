import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnvConfig } from "./config";

export function isSupabaseServerConfigured(): boolean {
  return Boolean(getSupabaseEnvConfig());
}

export async function createClient() {
  const config = getSupabaseEnvConfig();

  if (!config) {
    throw new Error(
      "Missing or invalid NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(config.url, config.anonKey, {
    cookieOptions: {
      name: config.storageKey,
    },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Components cannot mutate cookies directly; proxy.ts handles refresh.
        }
      },
    },
  });
}

export interface AuthenticatedServerContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  userEmail: string;
}

/**
 * Safely resolve the authenticated Supabase session for Server Components.
 * Never throws on missing/invalid env vars, unreadable cookies, or JWT errors.
 */
export async function getAuthenticatedServerContext(): Promise<AuthenticatedServerContext | null> {
  if (!isSupabaseServerConfigured()) {
    return null;
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims?.sub) {
      return null;
    }

    return {
      supabase,
      userId: data.claims.sub,
      userEmail:
        typeof data.claims.email === "string"
          ? data.claims.email
          : "reseller@tapreview.app",
    };
  } catch (err) {
    console.error("[supabase/server] Failed to resolve auth claims:", err);
    return null;
  }
}
