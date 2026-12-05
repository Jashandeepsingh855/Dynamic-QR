import { defineCloudflareConfig } from "@opennextjs/cloudflare";
// import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

export default defineCloudflareConfig({
  // For ISR / Next.js data caching on Cloudflare, optionally enable R2 caching:
  // incrementalCache: r2IncrementalCache,
});
