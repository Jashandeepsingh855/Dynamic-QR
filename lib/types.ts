export interface Card {
  id: string;
  user_id: string;
  slug: string;
  business_name: string;
  client_phone: string | null;
  destination_url: string;
  logo_url: string | null;
  qr_color: string;
  qr_label: string | null;
  scan_count: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CardFormInput {
  slug: string;
  business_name: string;
  client_phone: string;
  destination_url: string;
  logo_url: string | null;
  qr_color: string;
  qr_label: string;
}

export const QR_COLOR_SWATCHES = [
  { name: "Obsidian Slate", hex: "#0F172A" },
  { name: "Royal Blue", hex: "#1E3A8A" },
  { name: "Deep Emerald", hex: "#065F46" },
  { name: "Warm Bronze", hex: "#7C2D12" },
] as const;

export const RESERVED_SLUGS = new Set([
  "login",
  "dashboard",
  "cards",
  "api",
  "auth",
  "_next",
  "favicon.ico",
]);
