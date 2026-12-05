export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
}

/**
 * Safely parse Supabase public env vars without throwing on missing values,
 * surrounding quotes, leading/trailing whitespace, or malformed URLs.
 */
export function getSupabaseEnvConfig(): SupabaseEnvConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(
    /^["']|["']$/g,
    ""
  );
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim().replace(
    /^["']|["']$/g,
    ""
  );

  if (!url || !anonKey) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return { url, anonKey };
  } catch {
    return null;
  }
}
