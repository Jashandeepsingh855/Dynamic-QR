import type { Card } from "./types";

export const RESERVED_SLUGS = new Set([
  "login",
  "dashboard",
  "cards",
  "api",
  "auth",
  "_next",
  "favicon.ico",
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
