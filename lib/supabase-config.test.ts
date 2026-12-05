import test from "node:test";
import assert from "node:assert/strict";
import { getSupabaseEnvConfig } from "./supabase/config.ts";

test("getSupabaseEnvConfig handles missing, quoted, invalid, and valid env vars safely", () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    assert.equal(getSupabaseEnvConfig(), null);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-valid-url";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    assert.equal(getSupabaseEnvConfig(), null);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "ftp://example.supabase.co";
    assert.equal(getSupabaseEnvConfig(), null);

    process.env.NEXT_PUBLIC_SUPABASE_URL = ' "https://demo.supabase.co" ';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = " 'sb-anon-123' ";
    assert.deepEqual(getSupabaseEnvConfig(), {
      url: "https://demo.supabase.co",
      anonKey: "sb-anon-123",
    });
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;

    if (prevKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
  }
});
