import type { Card } from "./types";

export const RESERVED_SLUGS = new Set([
  "q",
  "login",
  "dashboard",
  "cards",
  "bills",
  "tracker",
  "settings",
  "design-preview",
  "api",
  "auth",
  "_next",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

/** Normalize user input into a URL-safe lowercase slug. */
export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-_]/g, "")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
}

/** Generate a clean slug from the business name or fallback to card-XXX. */
export function generateCardSlug(businessName?: string): string {
  const num = Math.floor(100 + Math.random() * 900);
  const base = businessName ? sanitizeSlug(businessName) : "";
  if (!base || RESERVED_SLUGS.has(base)) {
    return `card-${num}`;
  }
  const shortBase = base.slice(0, 24).replace(/-+$/g, "");
  return `${shortBase}-${num}`;
}

/** Reject dangerous schemes; allow only http/https destinations. */
export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Prepend https:// if user omitted a scheme, then validate as http/https. */
export function normalizeDestinationUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  return isSafeHttpUrl(candidate) ? candidate : null;
}

export function isValidHexColor(hex: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(hex.trim());
}

/** Detect Vercel preview deployment URLs so QR codes never encode ephemeral preview links. */
export function isPreviewDeploymentHost(originOrHost: string): boolean {
  const host = originOrHost
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .toLowerCase();
  if (!host.endsWith(".vercel.app")) return false;
  return /-git-/.test(host) || /-[a-z0-9]{9}-[a-z0-9-]+s-projects\.vercel\.app$/.test(host);
}

/**
 * Resolve the canonical public origin for QR codes:
 * 1) Explicit NEXT_PUBLIC_SITE_URL
 * 2) Vercel's clean production URL (NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL)
 * 3) Runtime browser origin (e.g. localhost:3000 or custom domain)
 */
export function resolveCanonicalOrigin(
  runtimeOrigin?: string,
  envSiteUrl = process.env.NEXT_PUBLIC_SITE_URL,
  envVercelProdUrl = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
): string {
  const explicit = envSiteUrl?.trim().replace(/\/+$/, "");
  if (explicit && isSafeHttpUrl(explicit)) {
    return explicit;
  }

  const vercelProd = envVercelProdUrl?.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  if (vercelProd) {
    return `https://${vercelProd}`;
  }

  if (runtimeOrigin && isSafeHttpUrl(runtimeOrigin)) {
    return runtimeOrigin.replace(/\/+$/, "");
  }

  return "https://tapreview.app";
}

export function computeDashboardStats(cards: Card[]) {
  const totalCards = cards.length;
  const totalScans = cards.reduce((sum, c) => sum + (c.scan_count || 0), 0);
  const activeCards = cards.filter((c) => c.is_active).length;
  const pausedCards = totalCards - activeCards;
  const topCard = cards.reduce<Card | null>(
    (best, c) => (!best || c.scan_count > best.scan_count ? c : best),
    null
  );

  return {
    totalCards,
    totalScans,
    activeCards,
    pausedCards,
    topCard,
  };
}
