import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseBrowserConfig } from "./config";

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseBrowserConfig());
}

export function createClient() {
  const config = getSupabaseBrowserConfig();

  if (!config) {
    throw new Error(
      "Missing or invalid NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables."
    );
  }

  return createBrowserClient(config.url, config.anonKey, {
    cookieOptions: {
      name: config.storageKey,
    },
  });
}
