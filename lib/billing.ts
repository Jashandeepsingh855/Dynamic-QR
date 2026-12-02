export type ServiceCategory =
  | "video_editing"
  | "web_menu"
  | "qr_nfc"
  | "branding"
  | "other";

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue";
export type InvoiceDocType = "INVOICE" | "ESTIMATE" | "RECEIPT";

export interface ServiceTile {
  icon: string;
  label: string;
}

export interface BillingProfile {
  id?: string;
  user_id?: string;
  brand_name: string;
  tagline: string;
  logo_url: string | null;
  accent_color: string;
  contact_email: string;
  phone: string;
  website: string;
  upi_id: string;
  bank_name: string;
  account_number: string;
  ifsc: string;
  default_terms: string[];
  cover_pillars: string[];
  service_tiles: ServiceTile[];
}

export interface InvoiceItemInput {
  id?: string;
  sort_order: number;
  description: string;
  service_category: ServiceCategory;
  quantity: number;
  unit_rate: number;
  line_total: number;
  metadata_json?: Record<string, string>;
}

export interface InvoiceRecord {
  id?: string;
  user_id?: string;
  invoice_number: string;
  doc_type: InvoiceDocType;
  issue_date: string;
  due_date: string;
  project_title: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  client_address: string;
  client_gstin: string;
  linked_card_slug: string;
  gst_enabled: boolean;
  gst_rate: number;
  discount_amount: number;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  status: InvoiceStatus;
  notes: string;
  template_id: string;
  brand_snapshot?: BillingProfile;
  items?: InvoiceItemInput[];
  created_at?: string;
  updated_at?: string;
}

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  video_editing: "Video Editing",
  web_menu: "Website & Menu",
  qr_nfc: "QR / NFC Cards",
  branding: "Brand & Print",
  other: "Other Service",
};

export const QUICK_SERVICE_PRESETS: {
  label: string;
  category: ServiceCategory;
  description: string;
  quantity: number;
  unit_rate: number;
}[] = [
  {
    label: "+ Website Design",
    category: "web_menu",
    description: "Website Design & Development",
    quantity: 1,
    unit_rate: 45000,
  },
  {
    label: "+ Menu Design",
    category: "web_menu",
    description: "Menu Design (Print & Digital Ready)",
    quantity: 1,
    unit_rate: 8000,
  },
  {
    label: "+ Video Edit",
    category: "video_editing",
    description: "Social Media Video Edit (30–60s)",
    quantity: 2,
    unit_rate: 5000,
  },
  {
    label: "+ NFC/QR Pack",
    category: "qr_nfc",
    description: "Dynamic QR & NFC Review Card Pack",
    quantity: 5,
    unit_rate: 999,
  },
];

export const EMPTY_BILLING_PROFILE: BillingProfile = {
  brand_name: "",
  tagline: "",
  logo_url: null,
  accent_color: "#D4F408",
  contact_email: "",
  phone: "",
  website: "",
  upi_id: "",
  bank_name: "",
  account_number: "",
  ifsc: "",
  default_terms: [
    "50% advance to start the project.",
    "Remaining 50% on final delivery.",
    "Revisions as per agreed scope.",
  ],
  cover_pillars: ["Strategy", "Design", "Video", "Web", "QR / NFC"],
  service_tiles: [
    { icon: "video", label: "Video Production & Editing" },
    { icon: "code", label: "Website Design & Development" },
    { icon: "utensils", label: "Menu Design (Cafe & Dining)" },
    { icon: "qr", label: "Smart NFC & QR Cards" },
    { icon: "layers", label: "Brand Identity & Print" },
    { icon: "megaphone", label: "Social Media Content" },
  ],
};

export function generateInvoiceNumber(): string {
  const yyyy = new Date().getFullYear();
  const suffix = String(Date.now()).slice(-3);
  return `INV-${yyyy}-${suffix}`;
}

export function createEmptyInvoice(
  defaultProfile?: BillingProfile,
  invoiceNumber = "INV-2026-101"
): InvoiceRecord {
  const today = new Date();
  const due = new Date(today.getTime() + 7 * 86400_000);
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");

  return {
    invoice_number: invoiceNumber,
    doc_type: "INVOICE",
    issue_date: `${yyyy}-${mm}-${dd}`,
    due_date: due.toISOString().slice(0, 10),
    project_title: "",
    client_name: "",
    client_email: "",
    client_phone: "",
    client_address: "",
    client_gstin: "",
    linked_card_slug: "",
    gst_enabled: true,
    gst_rate: 18,
    discount_amount: 0,
    subtotal: 0,
    tax_amount: 0,
    total_amount: 0,
    status: "draft",
    notes: "",
    template_id: "trifold-agency",
    brand_snapshot: defaultProfile ?? EMPTY_BILLING_PROFILE,
    items: [
      {
        sort_order: 0,
        description: "",
        service_category: "web_menu",
        quantity: 1,
        unit_rate: 0,
        line_total: 0,
      },
    ],
  };
}

export function computeLineTotal(quantity: number, unitRate: number): number {
  const q = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  const r = Number.isFinite(unitRate) && unitRate >= 0 ? unitRate : 0;
  return Math.round(q * r * 100) / 100;
}

export function computeInvoiceTotals(
  items: Pick<InvoiceItemInput, "quantity" | "unit_rate">[],
  gstEnabled: boolean,
  gstRate: number,
  discountAmount = 0
) {
  const subtotal = items.reduce(
    (sum, item) => sum + computeLineTotal(item.quantity, item.unit_rate),
    0
  );
  const safeDiscount =
    Number.isFinite(discountAmount) && discountAmount > 0
      ? Math.min(discountAmount, subtotal)
      : 0;
  const taxable = Math.max(0, subtotal - safeDiscount);
  const rate =
    gstEnabled && Number.isFinite(gstRate) && gstRate > 0 ? gstRate : 0;
  const tax_amount = Math.round(taxable * (rate / 100) * 100) / 100;
  const total_amount = Math.round((taxable + tax_amount) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    tax_amount,
    total_amount,
  };
}

export function formatInr(amount: number, withSymbol = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(safe);
  return withSymbol ? `₹${formatted}` : formatted;
}

export function formatInvoiceDate(isoDate: string): string {
  if (!isoDate) return "—";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
