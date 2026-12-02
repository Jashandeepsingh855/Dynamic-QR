"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Receipt,
  IndianRupee,
  CheckCircle2,
  Clock,
  FilePlus2,
  Search,
  Trash2,
  ExternalLink,
  AlertTriangle,
  Loader2,
  Copy,
  BarChart3,
  Eye,
  X,
  MessageSquare,
  ClipboardCheck,
  Pencil,
  UserPlus,
  QrCode,
  Wallet,
  Download,
  Settings,
} from "lucide-react";
import {
  DELIVERY_STATUS_LABELS,
  EMPTY_BILLING_PROFILE,
  PAYMENT_STATUS_LABELS,
  PRIMARY_CATEGORY_LABELS,
  buildUpiPaymentUri,
  buildWhatsAppSummary,
  computeMonthlySalesBreakdown,
  computePaymentSummary,
  computeServicePendingSummary,
  formatInr,
  formatInvoiceDate,
  mergeBillingProfile,
  type BillingProfile,
  type DeliveryStatus,
  type InvoiceRecord,
  type PaymentStatus,
  type PrimaryServiceFilter,
} from "@/lib/billing";
import {
  deleteInvoiceById,
  loadBillingProfile,
  loadInvoices,
  saveBillingProfile,
  updateInvoiceTracking,
} from "@/lib/billing-store";
import { AppShell } from "./AppShell";
import { QrCodePreview } from "./QrCodePreview";
import { useInvoicePdfDownload } from "./billing/useInvoicePdfDownload";
import {
  TrackerAddJobDrawer,
  type ExistingClientPreset,
} from "./TrackerAddJobDrawer";
import { useToast } from "./ToastProvider";

export type BillsViewMode = "invoices" | "tracker" | "sales";

interface BillsListClientProps {
  userId: string;
  userEmail: string;
  mode?: BillsViewMode;
  initialCategory?: PrimaryServiceFilter;
}

const PAYMENT_STYLES: Record<PaymentStatus, string> = {
  draft: "bg-slate-100 text-slate-600 border-slate-200",
  unpaid: "bg-slate-100 text-slate-700 border-slate-200",
  advance_paid: "bg-blue-50 text-blue-700 border-blue-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  overdue: "bg-rose-50 text-rose-700 border-rose-200",
};

const DELIVERY_STYLES: Record<DeliveryStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  in_progress: "bg-blue-50 text-blue-700 border-blue-200",
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-slate-100 text-slate-800 border-slate-300",
};

export function BillsListClient({
  userId,
  userEmail,
  mode = "tracker",
  initialCategory,
}: BillsListClientProps) {
  const { showToast } = useToast();
  const { downloadingKey, downloadInvoicePdf, pdfHostNode } =
    useInvoicePdfDownload();
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [brandProfile, setBrandProfile] = useState<BillingProfile>(
    EMPTY_BILLING_PROFILE
  );
  const [loading, setLoading] = useState(true);
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("supabase");

  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"all" | PaymentStatus>("all");
  const [deliveryFilter, setDeliveryFilter] = useState<"all" | DeliveryStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | PrimaryServiceFilter>(
    initialCategory ?? "all"
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [upiModalId, setUpiModalId] = useState<string | null>(null);
  const [quickUpiInput, setQuickUpiInput] = useState("");
  const [savingUpi, setSavingUpi] = useState(false);
  const [drawerInvoice, setDrawerInvoice] = useState<
    InvoiceRecord | null | undefined
  >(undefined);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [invRes, profRes] = await Promise.all([
        loadInvoices(userId),
        loadBillingProfile(userId),
      ]);
      if (!active) return;
      setInvoices(invRes.invoices);
      setBrandProfile(profRes.profile);
      setQuickUpiInput(profRes.profile.upi_id || "");
      setStorageMode(invRes.source);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  const upiModalInvoice = useMemo(
    () => invoices.find((i) => i.id === upiModalId) ?? null,
    [invoices, upiModalId]
  );

  const existingClients = useMemo<ExistingClientPreset[]>(() => {
    const map = new Map<string, ExistingClientPreset>();
    for (const inv of invoices) {
      const name = inv.client_name.trim();
      if (!name) continue;
      const key = `${name.toLowerCase()}::${inv.client_phone.trim()}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          client_name: name,
          client_phone: inv.client_phone,
          client_email: inv.client_email,
          client_address: inv.client_address,
          client_gstin: inv.client_gstin,
          linked_card_slug: inv.linked_card_slug,
        });
      }
    }
    return Array.from(map.values());
  }, [invoices]);

  useEffect(() => {
    if (!upiModalId && drawerInvoice === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setUpiModalId(null);
        setDrawerInvoice(undefined);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [upiModalId, drawerInvoice]);

  const stats = useMemo(() => {
    const totalCount = invoices.length;
    const totalBilled = invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const collectedAmount = invoices.reduce(
      (s, i) =>
        s +
        (i.payment_status === "paid"
          ? Number(i.total_amount || 0)
          : Number(i.advance_amount || 0)),
      0
    );
    const balanceDue = Math.max(0, totalBilled - collectedAmount);
    return { totalCount, totalBilled, collectedAmount, balanceDue };
  }, [invoices]);

  const monthlyBreakdown = useMemo(
    () => computeMonthlySalesBreakdown(invoices),
    [invoices]
  );

  const servicePending = useMemo(
    () => computeServicePendingSummary(invoices),
    [invoices]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (paymentFilter !== "all" && inv.payment_status !== paymentFilter) return false;
      if (mode === "tracker") {
        if (deliveryFilter !== "all" && inv.delivery_status !== deliveryFilter) {
          return false;
        }
        if (
          categoryFilter !== "all" &&
          inv.primary_service_category !== categoryFilter
        ) {
          return false;
        }
      }

      const refDate =
        mode === "tracker"
          ? inv.delivery_date || inv.start_date || inv.issue_date || ""
          : inv.issue_date || "";
      if (dateFrom && refDate && refDate < dateFrom) return false;
      if (dateTo && refDate && refDate > dateTo) return false;

      if (!q) return true;
      return (
        inv.invoice_number.toLowerCase().includes(q) ||
        inv.client_name.toLowerCase().includes(q) ||
        inv.client_phone.toLowerCase().includes(q) ||
        inv.client_email.toLowerCase().includes(q) ||
        inv.linked_card_slug.toLowerCase().includes(q) ||
        inv.project_title.toLowerCase().includes(q)
      );
    });
  }, [
    invoices,
    mode,
    search,
    paymentFilter,
    deliveryFilter,
    categoryFilter,
    dateFrom,
    dateTo,
  ]);

  async function handlePaymentChange(inv: InvoiceRecord, next: PaymentStatus) {
    if (!inv.id) return;
    const nextAdvance =
      next === "paid"
        ? inv.total_amount
        : next === "unpaid" || next === "draft"
        ? 0
        : inv.advance_amount;
    const summary = computePaymentSummary(inv.total_amount, nextAdvance, next);
    const patch = {
      payment_status: next,
      advance_amount: summary.advance_amount,
      balance_due: summary.balance_due,
    };

    setInvoices((prev) =>
      prev.map((i) => (i.id === inv.id ? { ...i, ...patch, status: next } : i))
    );
    await updateInvoiceTracking(userId, inv, patch);
    showToast(`Updated ${inv.invoice_number} payment to ${PAYMENT_STATUS_LABELS[next]}.`);
  }

  async function handleDeliveryChange(inv: InvoiceRecord, next: DeliveryStatus) {
    if (!inv.id) return;
    setInvoices((prev) =>
      prev.map((i) => (i.id === inv.id ? { ...i, delivery_status: next } : i))
    );
    await updateInvoiceTracking(userId, inv, { delivery_status: next });
    showToast(`Updated ${inv.invoice_number} delivery to ${DELIVERY_STATUS_LABELS[next]}.`);
  }

  function getEffectiveProfile(inv: InvoiceRecord): BillingProfile {
    return mergeBillingProfile(brandProfile, inv.brand_snapshot);
  }

  async function handleCopyWhatsApp(inv: InvoiceRecord) {
    const text = buildWhatsAppSummary(
      inv,
      inv.items ?? [],
      getEffectiveProfile(inv)
    );
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied WhatsApp reminder for ${inv.invoice_number}.`);
    } catch {
      showToast("Could not copy to clipboard.", "error");
    }
  }

  async function handleSendWhatsApp(inv: InvoiceRecord) {
    const text = buildWhatsAppSummary(
      inv,
      inv.items ?? [],
      getEffectiveProfile(inv)
    );
    const digits = inv.client_phone.replace(/[^\d]/g, "");
    if (!digits) {
      try {
        await navigator.clipboard.writeText(text);
        showToast("No phone saved — copied WhatsApp message to clipboard.");
      } catch {
        showToast("No client phone saved on this record.", "error");
      }
      return;
    }
    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  async function handleQuickSaveUpi() {
    const cleaned = quickUpiInput.trim();
    if (!cleaned.includes("@")) {
      showToast("Enter a valid UPI ID (e.g. name@okaxis).", "error");
      return;
    }
    setSavingUpi(true);
    try {
      const updated = { ...brandProfile, upi_id: cleaned };
      const res = await saveBillingProfile(userId, updated);
      setBrandProfile(res.profile);
      showToast("Saved UPI ID to your billing profile.");
    } finally {
      setSavingUpi(false);
    }
  }

  async function handleDelete(inv: InvoiceRecord) {
    if (!inv.id) return;
    if (!window.confirm(`Delete invoice ${inv.invoice_number} for ${inv.client_name}?`)) {
      return;
    }
    setDeletingId(inv.id);
    try {
      await deleteInvoiceById(userId, inv.id);
      setInvoices((prev) => prev.filter((i) => i.id !== inv.id));
      if (upiModalId === inv.id) setUpiModalId(null);
      showToast(`Deleted ${inv.invoice_number}.`);
    } finally {
      setDeletingId(null);
    }
  }

  const upiModalProfile = upiModalInvoice
    ? getEffectiveProfile(upiModalInvoice)
    : brandProfile;
  const upiModalUri = upiModalInvoice
    ? buildUpiPaymentUri({
        upiId: upiModalProfile.upi_id,
        payeeName: upiModalProfile.brand_name,
        amount: upiModalInvoice.balance_due,
        invoiceNumber: upiModalInvoice.invoice_number,
      })
    : null;

  const headerMeta =
    mode === "invoices"
      ? {
          badge: "Billing & Invoices",
          title: "All Invoices",
          subtitle:
            "Create, browse, edit, and print standalone 3-page PDF client invoices.",
        }
      : mode === "sales"
      ? {
          badge: "Agency Tracker",
          title: "Monthly Sales & Services",
          subtitle:
            "Automatic monthly revenue, collected payments, pending balances, and service category breakdown.",
        }
      : {
          badge: "Agency Tracker",
          title: "Job & Payment Tracker",
          subtitle:
            "Track every client order A–Z from onboarding and manufacturing dates through advance payments and UPI balance settlement.",
        };

  return (
    <AppShell
      userEmail={userEmail}
      searchQuery={mode === "sales" ? undefined : search}
      onSearchChange={mode === "sales" ? undefined : setSearch}
    >
      <div className="p-4 sm:p-6 max-w-[1540px] mx-auto space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700 font-mono text-[10px] font-semibold uppercase tracking-wide">
                {headerMeta.badge}
              </span>
              <span className="text-slate-500 text-xs flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Isolated From QR Fleet
              </span>
            </div>
            <h1 className="font-heading text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight">
              {headerMeta.title}
            </h1>
            <p className="text-sm text-slate-500 max-w-2xl">
              {headerMeta.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full md:w-auto">
            {mode === "tracker" && (
              <>
                <Link
                  href="/settings"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-all truncate"
                  title="Configure default UPI ID and brand payment details"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {brandProfile.upi_id
                      ? `UPI: ${brandProfile.upi_id}`
                      : "Setup Default UPI"}
                  </span>
                </Link>
                <Link
                  href="/tracker/sales"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-all"
                >
                  <BarChart3 className="w-4 h-4 shrink-0" />
                  <span>Monthly Sales &amp; Services</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerInvoice(null)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>+ Add Client / Job</span>
                </button>
              </>
            )}
            {mode === "sales" && (
              <>
                <Link
                  href="/tracker"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-all"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Job &amp; Payment Tracker</span>
                </Link>
                <Link
                  href="/bills/new"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>New Invoice</span>
                </Link>
              </>
            )}
            {mode === "invoices" && (
              <Link
                href="/bills/new"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>New Invoice</span>
              </Link>
            )}
          </div>
        </div>

        {storageMode === "local" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Using local browser storage fallback. Run{" "}
              <code className="font-mono font-semibold">
                supabase-billing-setup.sql
              </code>{" "}
              in your Supabase SQL Editor to sync invoices to the cloud.
            </span>
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Total Bills Tracked
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="font-heading text-2xl font-bold text-slate-900">
                {stats.totalCount}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Total Billed
              </span>
              <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="font-heading text-2xl font-bold text-slate-900">
                {formatInr(stats.totalBilled)}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Collected / Advance Received
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-[#10B981] flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="font-heading text-2xl font-bold text-emerald-700">
                {formatInr(stats.collectedAmount)}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Total Balance Due
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="font-heading text-2xl font-bold text-slate-900">
                {formatInr(stats.balanceDue)}
              </span>
            </div>
          </div>
        </div>

        {/* Invoices / Tracker Table + Filter Bar */}
        {mode !== "sales" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2.5">
            <div className="relative sm:col-span-2 lg:flex-1 lg:min-w-[200px] lg:max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  mode === "tracker"
                    ? "Search invoice #, client, slug..."
                    : "Search invoice #, client, project..."
                }
                className="w-full pl-8 pr-3 py-2 lg:py-1.5 bg-slate-50 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by payment status"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as "all" | PaymentStatus)}
              className="w-full lg:w-auto px-2.5 py-2 lg:py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
            >
              <option value="all">Payment: All</option>
              <option value="draft">Draft</option>
              <option value="unpaid">Unpaid</option>
              <option value="advance_paid">Advance Paid</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
            </select>

            {mode === "tracker" && (
              <>
                <select
                  aria-label="Filter by delivery status"
                  value={deliveryFilter}
                  onChange={(e) => setDeliveryFilter(e.target.value as "all" | DeliveryStatus)}
                  className="w-full lg:w-auto px-2.5 py-2 lg:py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
                >
                  <option value="all">Work/Delivery: All</option>
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress / Manufacturing</option>
                  <option value="delivered">Delivered</option>
                  <option value="completed">Completed</option>
                </select>

                <select
                  aria-label="Filter by service category"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as "all" | PrimaryServiceFilter)
                  }
                  className="w-full lg:w-auto px-2.5 py-2 lg:py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
                >
                  <option value="all">Service: All</option>
                  <option value="video_editing">Video Editing</option>
                  <option value="web_menu">Websites &amp; Menus</option>
                  <option value="qr_nfc">QR &amp; NFC Cards</option>
                  <option value="branding">Brand &amp; Print</option>
                  <option value="mixed">Mixed Services</option>
                </select>
              </>
            )}

            <div className="sm:col-span-2 lg:col-span-1 flex items-center gap-1.5 text-xs text-slate-500">
              <span className="shrink-0">Date:</span>
              <input
                type="date"
                aria-label="Filter date from"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="flex-1 min-w-0 px-2 py-1.5 lg:py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
              />
              <span>–</span>
              <input
                type="date"
                aria-label="Filter date to"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="flex-1 min-w-0 px-2 py-1.5 lg:py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                {mode === "tracker" ? "Loading tracker records..." : "Loading invoices..."}
              </span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
                <Receipt className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-heading text-base font-bold text-slate-900">
                  {invoices.length === 0
                    ? "No invoices saved yet"
                    : "No matching records"}
                </h2>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {mode === "tracker"
                    ? "Generate a bill in the Invoice Maker to start tracking jobs, advance payments, and deliveries."
                    : "Create your first 3-page PDF invoice in the Invoice Maker."}
                </p>
              </div>
              {mode === "tracker" ? (
                <button
                  type="button"
                  onClick={() => setDrawerInvoice(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>+ Add Client / Job</span>
                </button>
              ) : (
                <Link
                  href="/bills/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>Create New Invoice</span>
                </Link>
              )}
            </div>
          ) : mode === "tracker" ? (
            <div className="p-4 space-y-3 bg-slate-50/50">
              {filtered.map((inv) => {
                const validItems = (inv.items ?? []).filter(
                  (i) => i.description.trim() || i.line_total > 0
                );
                return (
                  <div
                    key={inv.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 hover:border-slate-300 transition-colors"
                  >
                    {/* Header: Client, Invoice #, Badges + Inline Payment & Delivery Dropdowns */}
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#2563EB]">
                            {inv.invoice_number}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-600 font-semibold">
                            {inv.doc_type}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-100 text-[#2563EB] text-[11px] font-semibold">
                            {PRIMARY_CATEGORY_LABELS[inv.primary_service_category]}
                          </span>
                          {inv.linked_card_slug && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px] text-slate-600">
                              /{inv.linked_card_slug}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <h3 className="font-heading text-base font-bold text-slate-900">
                            {inv.client_name}
                          </h3>
                          {inv.client_phone && (
                            <span className="font-mono text-xs text-slate-600">
                              {inv.client_phone}
                            </span>
                          )}
                        </div>
                        {inv.project_title && (
                          <p className="text-xs text-slate-600 font-medium">
                            {inv.project_title}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0">
                        <div className="flex flex-col gap-0.5 flex-1 sm:flex-none">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                            Payment Status
                          </span>
                          <select
                            aria-label={`Payment status for ${inv.invoice_number}`}
                            value={inv.payment_status}
                            onChange={(e) =>
                              void handlePaymentChange(
                                inv,
                                e.target.value as PaymentStatus
                              )
                            }
                            className={`w-full px-3 py-2 sm:py-1.5 rounded-lg border font-mono text-xs font-semibold cursor-pointer focus:outline-none ${
                              PAYMENT_STYLES[inv.payment_status]
                            }`}
                          >
                            {Object.entries(PAYMENT_STATUS_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-0.5 flex-1 sm:flex-none">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                            Work / Delivery
                          </span>
                          <select
                            aria-label={`Delivery status for ${inv.invoice_number}`}
                            value={inv.delivery_status}
                            onChange={(e) =>
                              void handleDeliveryChange(
                                inv,
                                e.target.value as DeliveryStatus
                              )
                            }
                            className={`w-full px-3 py-2 sm:py-1.5 rounded-lg border font-mono text-xs font-semibold cursor-pointer focus:outline-none ${
                              DELIVERY_STYLES[inv.delivery_status]
                            }`}
                          >
                            {Object.entries(DELIVERY_STATUS_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Details Grid: Dates, Money Breakdown, Line Items */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                          Dates
                        </span>
                        <p className="font-mono text-slate-700">
                          Start / Mfg:{" "}
                          <strong className="text-slate-900">
                            {formatInvoiceDate(inv.start_date)}
                          </strong>
                        </p>
                        <p className="font-mono text-slate-700">
                          Delivery / Due:{" "}
                          <strong className="text-slate-900">
                            {formatInvoiceDate(inv.delivery_date || inv.due_date)}
                          </strong>
                        </p>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                          Money Breakdown
                        </span>
                        <div className="flex items-center justify-between font-mono text-slate-700">
                          <span>
                            Total:{" "}
                            <strong className="text-slate-900">
                              {formatInr(inv.total_amount)}
                            </strong>
                          </span>
                          <span>
                            Paid:{" "}
                            <strong className="text-emerald-700">
                              {formatInr(inv.advance_amount)}
                            </strong>
                          </span>
                        </div>
                        <div
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-mono text-xs font-bold ${
                            inv.balance_due > 0
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-900"
                          }`}
                        >
                          <span>
                            {inv.balance_due > 0
                              ? `Balance Due: ${formatInr(inv.balance_due)}`
                              : "Settled (₹0 Due)"}
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                          Services ({validItems.length})
                        </span>
                        <p className="text-slate-700 line-clamp-2">
                          {validItems.length > 0
                            ? validItems
                                .map((i) => `${i.description || "Service"} × ${i.quantity}`)
                                .join(" • ")
                            : "No line items"}
                        </p>
                        {inv.payment_reference && (
                          <p className="font-mono text-[10px] text-slate-500">
                            Ref: {inv.payment_reference}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Clear Labeled Action Buttons */}
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleSendWhatsApp(inv)}
                        className="justify-center px-3 py-2 sm:py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>WhatsApp</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setUpiModalId(inv.id ?? null)}
                        className="justify-center px-3 py-2 sm:py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <QrCode className="w-3.5 h-3.5 shrink-0" />
                        <span>UPI QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDrawerInvoice(inv)}
                        className="col-span-2 sm:col-span-1 justify-center px-3 py-2 sm:py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Wallet className="w-3.5 h-3.5 shrink-0" />
                        <span>Record Payment / Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(downloadingKey)}
                        onClick={() =>
                          downloadInvoicePdf({
                            invoice: inv,
                            items: inv.items ?? [],
                            profile: getEffectiveProfile(inv),
                          })
                        }
                        className="justify-center px-3 py-2 sm:py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        {downloadingKey === (inv.id ?? inv.invoice_number) ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Download className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {downloadingKey === (inv.id ?? inv.invoice_number)
                            ? "Exporting..."
                            : "Download PDF"}
                        </span>
                      </button>

                      <Link
                        href={`/bills/new?id=${inv.id}&view=invoice`}
                        className="justify-center px-3 py-2 sm:py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>3-Page Bill</span>
                      </Link>

                      <button
                        type="button"
                        disabled={deletingId === inv.id}
                        onClick={() => void handleDelete(inv)}
                        className="col-span-2 sm:col-span-1 sm:ml-auto justify-center px-2.5 py-2 sm:py-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        {deletingId === inv.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* Mobile Invoice Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filtered.map((inv) => (
                  <div key={inv.id} className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/bills/new?id=${inv.id}&view=invoice`}
                          className="font-mono font-bold text-[#2563EB] hover:underline"
                        >
                          {inv.invoice_number}
                        </Link>
                        <h3 className="font-heading text-sm font-bold text-slate-900 truncate mt-0.5">
                          {inv.client_name}
                        </h3>
                        {inv.project_title && (
                          <p className="text-[11px] text-slate-500 truncate">
                            {inv.project_title}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border font-mono text-[10px] font-semibold shrink-0 ${
                          PAYMENT_STYLES[inv.payment_status]
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[inv.payment_status]}
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 font-mono">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-sans">
                          Issued / Due
                        </span>
                        <span className="text-[11px] text-slate-700">
                          {formatInvoiceDate(inv.issue_date)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900 block">
                          {formatInr(inv.total_amount)}
                        </span>
                        <span
                          className={`text-[10px] ${
                            inv.balance_due > 0
                              ? "text-amber-700 font-semibold"
                              : "text-emerald-700 font-semibold"
                          }`}
                        >
                          Due: {formatInr(inv.balance_due)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={Boolean(downloadingKey)}
                        onClick={() =>
                          downloadInvoicePdf({
                            invoice: inv,
                            items: inv.items ?? [],
                            profile: getEffectiveProfile(inv),
                          })
                        }
                        className="justify-center py-2 px-3 rounded-lg bg-[#0F172A] text-white font-semibold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </button>
                      <Link
                        href={`/bills/new?id=${inv.id}&view=invoice`}
                        className="justify-center py-2 px-3 rounded-lg bg-slate-100 text-slate-800 font-semibold inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </Link>
                      <Link
                        href={`/bills/new?id=${inv.id}`}
                        className="justify-center py-2 px-3 rounded-lg border border-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleCopyWhatsApp(inv)}
                        className="justify-center py-2 px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold inline-flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-mono text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-4 font-semibold">Invoice #</th>
                    <th className="py-2.5 px-4 font-semibold">Client &amp; Project</th>
                    <th className="py-2.5 px-4 font-semibold">Dates</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Amount / Due</th>
                    <th className="py-2.5 px-4 text-center font-semibold">Status</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filtered.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <Link
                          href={`/bills/new?id=${inv.id}&view=invoice`}
                          className="font-mono text-xs font-bold text-[#2563EB] hover:underline"
                        >
                          {inv.invoice_number}
                        </Link>
                        <div>
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[9px] text-slate-600 font-semibold">
                            {inv.doc_type}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[13px] font-semibold text-slate-900">
                          {inv.client_name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[240px]">
                          {inv.project_title || inv.client_phone || inv.client_email || "—"}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        <p>Issued: {formatInvoiceDate(inv.issue_date)}</p>
                        <p className="text-slate-400">
                          Due: {formatInvoiceDate(inv.due_date)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {formatInr(inv.total_amount)}
                        </p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          Paid {formatInr(inv.advance_amount)} • Due{" "}
                          <span
                            className={
                              inv.balance_due > 0
                                ? "text-amber-700 font-semibold"
                                : "text-emerald-700 font-semibold"
                            }
                          >
                            {formatInr(inv.balance_due)}
                          </span>
                        </p>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-semibold ${
                            PAYMENT_STYLES[inv.payment_status]
                          }`}
                        >
                          {PAYMENT_STATUS_LABELS[inv.payment_status]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={Boolean(downloadingKey)}
                            onClick={() =>
                              downloadInvoicePdf({
                                invoice: inv,
                                items: inv.items ?? [],
                                profile: getEffectiveProfile(inv),
                              })
                            }
                            className="px-2 py-1 rounded-md bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            {downloadingKey === (inv.id ?? inv.invoice_number) ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            <span>Download PDF</span>
                          </button>
                          <Link
                            href={`/bills/new?id=${inv.id}&view=invoice`}
                            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View</span>
                          </Link>
                          <Link
                            href={`/bills/new?id=${inv.id}`}
                            title="Edit Invoice"
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => void handleCopyWhatsApp(inv)}
                            title="Copy WhatsApp Summary"
                            className="p-1.5 rounded-md text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === inv.id}
                            onClick={() => void handleDelete(inv)}
                            title="Delete Invoice"
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            {deletingId === inv.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>
        )}

        {/* Pending Jobs by Service Category + Monthly Sales Breakdown (/tracker/sales) */}
        {mode === "sales" && (
          <>
            <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    Pending Jobs by Service Category
                  </h2>
                  <p className="text-xs text-slate-500">
                    Active workload, remaining balances, and next scheduled delivery dates
                  </p>
                </div>
                <Link
                  href="/tracker"
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  View all in Job Tracker →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(
                  [
                    { key: "video_editing", label: "Video Editing" },
                    { key: "web_menu", label: "Websites & Menus" },
                    { key: "qr_nfc", label: "QR & NFC Cards" },
                    { key: "mixed", label: "Mixed Services" },
                  ] as const
                ).map((cat) => {
                  const row = servicePending[cat.key];
                  return (
                    <Link
                      key={cat.key}
                      href={`/tracker?category=${cat.key}`}
                      className="p-3.5 rounded-lg bg-slate-50 hover:bg-slate-100/80 border border-slate-200 flex flex-col justify-between gap-1.5 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-800">
                          {cat.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-mono text-[10px] font-semibold text-slate-700">
                          {row.activeCount} active
                        </span>
                      </div>
                      <p className="font-mono text-xs text-slate-500">
                        Pending due:{" "}
                        <strong className="text-slate-900">
                          {formatInr(row.pendingBalance)}
                        </strong>
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        Next delivery:{" "}
                        <span className="text-slate-700 font-medium">
                          {row.nextDeliveryDate
                            ? formatInvoiceDate(row.nextDeliveryDate)
                            : "None scheduled"}
                        </span>
                      </p>
                    </Link>
                  );
                })}
              </div>
            </section>

            <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-heading text-base font-bold text-slate-900">
                      Monthly Sales &amp; Service Breakdown
                    </h2>
                    <p className="text-xs text-slate-500">
                      Aggregated automatically from saved invoices and line items
                    </p>
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Calculating monthly sales...</span>
                </div>
              ) : monthlyBreakdown.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 text-center">
                  Monthly sales and per-service earnings will appear here once you
                  generate your first invoice.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-mono text-[11px] uppercase tracking-wider">
                        <th className="py-2.5 px-4 font-semibold">Month</th>
                        <th className="py-2.5 px-4 text-center font-semibold">Orders</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Total Billed</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Collected</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Balance Due</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Video Editing</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Websites &amp; Menus</th>
                        <th className="py-2.5 px-4 text-right font-semibold">QR &amp; NFC</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Mixed Packages</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-mono">
                      {monthlyBreakdown.map((m) => (
                        <tr key={m.monthKey} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-sans font-semibold text-slate-900">
                            {m.monthLabel}
                          </td>
                          <td className="py-3 px-4 text-center text-slate-700">
                            {m.invoiceCount}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900">
                            {formatInr(m.totalBilled)}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                            {formatInr(m.collectedAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-amber-700">
                            {formatInr(m.balanceDue)}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-700">
                            {formatInr(m.byCategory.video_editing)}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-700">
                            {formatInr(m.byCategory.web_menu)}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-700">
                            {formatInr(m.byCategory.qr_nfc)}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-700">
                            {formatInr(m.mixedBilled)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Dynamic UPI QR Modal */}
      {mode === "tracker" && upiModalInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          data-lenis-prevent
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setUpiModalId(null);
          }}
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-[#2563EB]">
                  {upiModalInvoice.invoice_number}
                </p>
                <h2 className="font-heading text-base font-bold text-slate-900">
                  {upiModalInvoice.client_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setUpiModalId(null)}
                aria-label="Close UPI QR modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono">
                <span>
                  Total: <strong>{formatInr(upiModalInvoice.total_amount)}</strong>
                </span>
                <span>
                  Due:{" "}
                  <strong className="text-amber-700">
                    {formatInr(upiModalInvoice.balance_due)}
                  </strong>
                </span>
              </div>

              {upiModalInvoice.balance_due <= 0 ? (
                <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>Fully Paid — ₹0 Balance Due</span>
                </div>
              ) : upiModalUri ? (
                <div className="flex flex-col items-center gap-3 p-4 rounded-xl border border-slate-200 bg-white">
                  <QrCodePreview
                    url={upiModalUri}
                    color="#0F172A"
                    dotStyle="square"
                    cornerStyle="square"
                    size={190}
                    showLogo={false}
                  />
                  <div className="text-center space-y-1">
                    <p className="font-heading text-sm font-bold text-slate-900">
                      Scan to Pay {formatInr(upiModalInvoice.balance_due)}
                    </p>
                    <p className="font-mono text-xs text-slate-600">
                      UPI ID: {upiModalProfile.upi_id}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(
                          `${upiModalProfile.upi_id} (Amount: ${formatInr(
                            upiModalInvoice.balance_due
                          )})`
                        );
                        showToast("Copied UPI ID & balance due!");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy UPI &amp; Amount</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSendWhatsApp(upiModalInvoice)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-semibold inline-flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Send via WhatsApp</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                  <p className="text-amber-900 font-medium">
                    No UPI ID is saved in your billing profile yet. Enter it
                    below to generate live UPI QRs automatically across all
                    tracker jobs:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={quickUpiInput}
                      onChange={(e) => setQuickUpiInput(e.target.value)}
                      placeholder="yourname@okaxis"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={savingUpi}
                      onClick={() => void handleQuickSaveUpi()}
                      className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold"
                    >
                      {savingUpi ? "Saving..." : "Save UPI"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Unified Add / Edit / Record Payment Drawer */}
      {mode === "tracker" && drawerInvoice !== undefined && (
        <TrackerAddJobDrawer
          key={drawerInvoice?.id ?? "new-job"}
          userId={userId}
          brandProfile={brandProfile}
          existingClients={existingClients}
          editingInvoice={drawerInvoice}
          onClose={() => setDrawerInvoice(undefined)}
          onSaved={(saved, source, isEdit) => {
            setInvoices((prev) =>
              isEdit
                ? prev.map((i) => (i.id === saved.id ? saved : i))
                : [saved, ...prev]
            );
            setStorageMode(source);
            setDrawerInvoice(undefined);
          }}
        />
      )}
      {pdfHostNode}
    </AppShell>
  );
}
