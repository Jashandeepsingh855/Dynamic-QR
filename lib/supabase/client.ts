import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnvConfig } from "./config";

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseEnvConfig());
}

export function createClient() {
  const config = getSupabaseEnvConfig();

  if (!config) {
    throw new Error(
      "Missing or invalid NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables."
    );
  }

  return createBrowserClient(config.url, config.anonKey);
}
