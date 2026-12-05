import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SUPABASE_UPSTREAM_URL,
  buildSupabaseProxyTargetUrl,
  getSupabaseBrowserConfig,
  getSupabaseEnvConfig,
  getSupabaseStorageKey,
  getSupabaseUpstreamUrl,
} from "./supabase/config.ts";

test("getSupabaseEnvConfig handles missing, quoted, invalid, and valid env vars safely", () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const prevUpstream = process.env.SUPABASE_UPSTREAM_URL;
  const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const prevUseProxy = process.env.NEXT_PUBLIC_SUPABASE_USE_PROXY;

  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_UPSTREAM_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_USE_PROXY;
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
      storageKey: "sb-demo-auth-token",
    });

    // If NEXT_PUBLIC_SUPABASE_URL is set to /supabase (relative or full URL), upstream avoids self-loop
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://stackvault.workers.dev/supabase";
    process.env.NEXT_PUBLIC_SITE_URL = "https://stackvault.workers.dev";
    assert.equal(getSupabaseUpstreamUrl(), DEFAULT_SUPABASE_UPSTREAM_URL);
    assert.deepEqual(getSupabaseEnvConfig(), {
      url: DEFAULT_SUPABASE_UPSTREAM_URL,
      anonKey: "sb-anon-123",
      storageKey: getSupabaseStorageKey(DEFAULT_SUPABASE_UPSTREAM_URL),
    });
    assert.deepEqual(getSupabaseBrowserConfig(), {
      url: "https://stackvault.workers.dev/supabase",
      anonKey: "sb-anon-123",
      storageKey: getSupabaseStorageKey(DEFAULT_SUPABASE_UPSTREAM_URL),
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = "/supabase";
    assert.deepEqual(getSupabaseEnvConfig(), {
      url: DEFAULT_SUPABASE_UPSTREAM_URL,
      anonKey: "sb-anon-123",
      storageKey: getSupabaseStorageKey(DEFAULT_SUPABASE_UPSTREAM_URL),
    });
    assert.deepEqual(getSupabaseBrowserConfig(), {
      url: "https://stackvault.workers.dev/supabase",
      anonKey: "sb-anon-123",
      storageKey: getSupabaseStorageKey(DEFAULT_SUPABASE_UPSTREAM_URL),
    });
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;

    if (prevKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;

    if (prevUpstream === undefined) delete process.env.SUPABASE_UPSTREAM_URL;
    else process.env.SUPABASE_UPSTREAM_URL = prevUpstream;

    if (prevSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;

    if (prevUseProxy === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_USE_PROXY;
    else process.env.NEXT_PUBLIC_SUPABASE_USE_PROXY = prevUseProxy;
  }
});

test("buildSupabaseProxyTargetUrl preserves subpath, collapses double /supabase, and preserves query string", () => {
  const target = buildSupabaseProxyTargetUrl(
    "https://stackvault.workers.dev/supabase/rest/v1/cards?select=*&slug=eq.ajaypoonia",
    "https://azofzwtwsnrhutjitjdt.supabase.co"
  );
  assert.equal(
    target.toString(),
    "https://azofzwtwsnrhutjitjdt.supabase.co/rest/v1/cards?select=*&slug=eq.ajaypoonia"
  );

  const doublePrefix = buildSupabaseProxyTargetUrl(
    "https://stackvault.workers.dev/supabase/supabase/auth/v1/token?grant_type=password",
    "https://azofzwtwsnrhutjitjdt.supabase.co"
  );
  assert.equal(
    doublePrefix.toString(),
    "https://azofzwtwsnrhutjitjdt.supabase.co/auth/v1/token?grant_type=password"
  );

  const rootTarget = buildSupabaseProxyTargetUrl(
    "https://stackvault.workers.dev/supabase?foo=bar",
    "https://azofzwtwsnrhutjitjdt.supabase.co"
  );
  assert.equal(
    rootTarget.toString(),
    "https://azofzwtwsnrhutjitjdt.supabase.co/?foo=bar"
  );
});
