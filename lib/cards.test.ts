import test from "node:test";
import assert from "node:assert/strict";
import {
  sanitizeSlug,
  generateCardSlug,
  isSafeHttpUrl,
  normalizeDestinationUrl,
  isValidHexColor,
  computeDashboardStats,
} from "./cards.ts";
import type { Card } from "./types.ts";

test("sanitizeSlug strips unsafe characters and normalizes spaces", () => {
  assert.equal(sanitizeSlug("  Sharma Sweets & Cafe! "), "sharma-sweets-cafe");
  assert.equal(sanitizeSlug("Card_101"), "card_101");
});

test("generateCardSlug avoids reserved paths and formats suffixes", () => {
  const reserved = generateCardSlug("dashboard");
  assert.match(reserved, /^card-\d{3}$/);

  const named = generateCardSlug("Royal Dental Clinic");
  assert.match(named, /^royal-dental-clinic-\d{3}$/);
});

test("URL validation rejects javascript: and accepts https:", () => {
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("https://g.page/r/test/review"), true);
  assert.equal(
    normalizeDestinationUrl("g.page/r/test/review"),
    "https://g.page/r/test/review"
  );
  assert.equal(normalizeDestinationUrl("ftp://example.com"), null);
});

test("isValidHexColor validates 6-digit hex codes", () => {
  assert.equal(isValidHexColor("#0F172A"), true);
  assert.equal(isValidHexColor("#fff"), false);
});

test("computeDashboardStats aggregates totals and top performer", () => {
  const sample: Card[] = [
    {
      id: "1",
      user_id: "u1",
      slug: "a",
      business_name: "Alpha Cafe",
      client_phone: null,
      destination_url: "https://example.com/a",
      logo_url: null,
      qr_color: "#0F172A",
      qr_label: null,
      scan_count: 120,
      is_active: true,
      created_at: "",
      updated_at: "",
    },
    {
      id: "2",
      user_id: "u1",
      slug: "b",
      business_name: "Beta Spa",
      client_phone: null,
      destination_url: "https://example.com/b",
      logo_url: null,
      qr_color: "#0F172A",
      qr_label: null,
      scan_count: 15,
      is_active: false,
      created_at: "",
      updated_at: "",
    },
  ];
  const stats = computeDashboardStats(sample);
  assert.equal(stats.totalCards, 2);
  assert.equal(stats.totalScans, 135);
  assert.equal(stats.activeCards, 1);
  assert.equal(stats.pausedCards, 1);
  assert.equal(stats.topCard?.business_name, "Alpha Cafe");
});
