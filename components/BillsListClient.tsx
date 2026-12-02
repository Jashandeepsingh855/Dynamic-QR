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
} from "lucide-react";
import {
  DELIVERY_STATUS_LABELS,
  EMPTY_BILLING_PROFILE,
  PAYMENT_STATUS_LABELS,
  PRIMARY_CATEGORY_LABELS,
  SERVICE_CATEGORY_LABELS,
  buildUpiPaymentUri,
  buildWhatsAppSummary,
  computeMonthlySalesBreakdown,
  computePaymentSummary,
  computeServicePendingSummary,
  formatInr,
  formatInvoiceDate,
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
  updateInvoiceTracking,
} from "@/lib/billing-store";
import { AppShell } from "./AppShell";
import { QrCodePreview } from "./QrCodePreview";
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

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [advanceInput, setAdvanceInput] = useState<string>("");
  const [refInput, setRefInput] = useState<string>("");
  const [startInput, setStartInput] = useState<string>("");
  const [deliveryDateInput, setDeliveryDateInput] = useState<string>("");
  const [slugInput, setSlugInput] = useState<string>("");
  const [savingDrawer, setSavingDrawer] = useState(false);
  const [showAddDrawer, setShowAddDrawer] = useState(false);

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
      setStorageMode(invRes.source);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  const selectedInvoice = useMemo(
    () => invoices.find((i) => i.id === selectedId) ?? null,
    [invoices, selectedId]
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

  function openDetailDrawer(inv: InvoiceRecord) {
    setSelectedId(inv.id ?? null);
    setAdvanceInput(String(inv.advance_amount ?? 0));
    setRefInput(inv.payment_reference ?? "");
    setStartInput(inv.start_date ?? "");
    setDeliveryDateInput(inv.delivery_date ?? "");
    setSlugInput(inv.linked_card_slug ?? "");
  }

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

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
    if (selectedId === inv.id) {
      setAdvanceInput(String(summary.advance_amount));
    }
    await updateInvoiceTracking(userId, inv, patch);
    showToast(`Updated ${inv.invoice_number} payment to ${PAYMENT_STATUS_LABELS[next]}.`);
  }

  async function handleSaveDrawerTracking(inv: InvoiceRecord) {
    if (!inv.id) return;
    const parsedAdvance = Number(advanceInput) || 0;
    const summary = computePaymentSummary(inv.total_amount, parsedAdvance);
    const patch = {
      advance_amount: summary.advance_amount,
      balance_due: summary.balance_due,
      payment_status: summary.payment_status,
      payment_reference: refInput.trim(),
      start_date: startInput,
      delivery_date: deliveryDateInput,
      linked_card_slug: slugInput.trim(),
    };

    setSavingDrawer(true);
    try {
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === inv.id ? { ...i, ...patch, status: summary.payment_status } : i
        )
      );
      await updateInvoiceTracking(userId, inv, patch);
      showToast(
        `Saved tracker update for ${inv.invoice_number} (Due: ${formatInr(
          summary.balance_due
        )}).`
      );
    } finally {
      setSavingDrawer(false);
    }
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
    const snap = inv.brand_snapshot;
    if (snap && (snap.upi_id || snap.brand_name)) {
      return { ...brandProfile, ...snap };
    }
    return brandProfile;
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

  function handleSendWhatsApp(inv: InvoiceRecord) {
    const text = buildWhatsAppSummary(
      inv,
      inv.items ?? [],
      getEffectiveProfile(inv)
    );
    const digits = inv.client_phone.replace(/[^\d]/g, "");
    const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
    window.open(`${base}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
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
      if (selectedId === inv.id) setSelectedId(null);
      showToast(`Deleted ${inv.invoice_number}.`);
    } finally {
      setDeletingId(null);
    }
  }

  const drawerProfile = selectedInvoice
    ? getEffectiveProfile(selectedInvoice)
    : brandProfile;
  const drawerUpiUri = selectedInvoice
    ? buildUpiPaymentUri({
        upiId: drawerProfile.upi_id,
        payeeName: drawerProfile.brand_name,
        amount: selectedInvoice.balance_due,
        invoiceNumber: selectedInvoice.invoice_number,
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {mode === "tracker" && (
              <>
                <Link
                  href="/tracker/sales"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-all"
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Monthly Sales &amp; Services</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setShowAddDrawer(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all"
                >
                  <UserPlus className="w-4 h-4" />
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
          <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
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
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by payment status"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as "all" | PaymentStatus)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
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
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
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
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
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

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>Date:</span>
              <input
                type="date"
                aria-label="Filter date from"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
              />
              <span>–</span>
              <input
                type="date"
                aria-label="Filter date to"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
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
                  onClick={() => setShowAddDrawer(true)}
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
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-mono text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-4 font-semibold">Invoice #</th>
                    <th className="py-2.5 px-4 font-semibold">
                      {mode === "tracker" ? "Client & Service" : "Client & Project"}
                    </th>
                    <th className="py-2.5 px-4 font-semibold">Dates</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Amount / Due</th>
                    <th className="py-2.5 px-4 text-center font-semibold">Payment</th>
                    {mode === "tracker" && (
                      <th className="py-2.5 px-4 text-center font-semibold">Work / Delivery</th>
                    )}
                    <th className="py-2.5 px-4 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filtered.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        {mode === "tracker" ? (
                          <button
                            type="button"
                            onClick={() => openDetailDrawer(inv)}
                            className="font-mono text-xs font-bold text-[#2563EB] hover:underline text-left"
                          >
                            {inv.invoice_number}
                          </button>
                        ) : (
                          <Link
                            href={`/bills/new?id=${inv.id}&view=invoice`}
                            className="font-mono text-xs font-bold text-[#2563EB] hover:underline"
                          >
                            {inv.invoice_number}
                          </Link>
                        )}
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
                        {mode === "tracker" ? (
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-100 text-[#2563EB] text-[10px] font-semibold">
                              {PRIMARY_CATEGORY_LABELS[inv.primary_service_category]}
                            </span>
                            {inv.linked_card_slug && (
                              <span className="font-mono text-[10px] text-slate-500">
                                /{inv.linked_card_slug}
                              </span>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500 truncate max-w-[240px]">
                            {inv.project_title || inv.client_phone || inv.client_email || "—"}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        <p>Issued: {formatInvoiceDate(inv.issue_date)}</p>
                        {mode === "tracker" ? (
                          (inv.start_date || inv.delivery_date) && (
                            <p className="text-slate-400">
                              {formatInvoiceDate(inv.start_date)} →{" "}
                              {formatInvoiceDate(inv.delivery_date)}
                            </p>
                          )
                        ) : (
                          <p className="text-slate-400">
                            Due: {formatInvoiceDate(inv.due_date)}
                          </p>
                        )}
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
                        {mode === "tracker" ? (
                          <select
                            aria-label={`Payment status for ${inv.invoice_number}`}
                            value={inv.payment_status}
                            onChange={(e) =>
                              void handlePaymentChange(
                                inv,
                                e.target.value as PaymentStatus
                              )
                            }
                            className={`px-2 py-1 rounded-full border font-mono text-[11px] font-semibold cursor-pointer focus:outline-none ${
                              PAYMENT_STYLES[inv.payment_status]
                            }`}
                          >
                            {Object.entries(PAYMENT_STATUS_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-semibold ${
                              PAYMENT_STYLES[inv.payment_status]
                            }`}
                          >
                            {PAYMENT_STATUS_LABELS[inv.payment_status]}
                          </span>
                        )}
                      </td>
                      {mode === "tracker" && (
                        <td className="py-3 px-4 text-center">
                          <select
                            aria-label={`Delivery status for ${inv.invoice_number}`}
                            value={inv.delivery_status}
                            onChange={(e) =>
                              void handleDeliveryChange(
                                inv,
                                e.target.value as DeliveryStatus
                              )
                            }
                            className={`px-2 py-1 rounded-full border font-mono text-[11px] font-semibold cursor-pointer focus:outline-none ${
                              DELIVERY_STYLES[inv.delivery_status]
                            }`}
                          >
                            {Object.entries(DELIVERY_STATUS_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {mode === "tracker" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openDetailDrawer(inv)}
                                title="Open A-to-Z Tracker Details"
                                className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Details</span>
                              </button>
                              {inv.payment_status !== "paid" && (
                                <button
                                  type="button"
                                  onClick={() => void handlePaymentChange(inv, "paid")}
                                  title="Mark Fully Paid"
                                  className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold transition-colors"
                                >
                                  Mark Paid
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <Link
                                href={`/bills/new?id=${inv.id}&view=invoice`}
                                className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                              >
                                <Eye className="w-3 h-3" />
                                <span>View PDF</span>
                              </Link>
                              <Link
                                href={`/bills/new?id=${inv.id}`}
                                title="Edit Invoice"
                                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Link>
                            </>
                          )}
                          {mode === "tracker" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSendWhatsApp(inv)}
                                title="Send WhatsApp Payment / Status Summary"
                                className="p-1.5 rounded-md text-emerald-700 hover:bg-emerald-50 transition-colors"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </button>
                              <Link
                                href={`/bills/new?id=${inv.id}&view=invoice`}
                                title="View 3-Page PDF"
                                className="p-1.5 rounded-md text-slate-500 hover:text-[#2563EB] hover:bg-blue-50 transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </Link>
                            </>
                          )}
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

      {/* A-to-Z Record Detail Slide-Over Drawer */}
      {mode === "tracker" && selectedInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          data-lenis-prevent
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <div className="w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {selectedInvoice.invoice_number}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border font-mono text-[10px] font-semibold ${
                      PAYMENT_STYLES[selectedInvoice.payment_status]
                    }`}
                  >
                    {PAYMENT_STATUS_LABELS[selectedInvoice.payment_status]}
                  </span>
                </div>
                <h2 className="font-heading text-lg font-bold text-slate-900 mt-0.5">
                  {selectedInvoice.client_name}
                </h2>
                {selectedInvoice.project_title && (
                  <p className="text-xs text-slate-500">
                    {selectedInvoice.project_title}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close tracker drawer"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 flex-1 text-xs">
              {/* Client & Reference */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-slate-400 block">Phone / WhatsApp</span>
                  <span className="font-medium text-slate-900">
                    {selectedInvoice.client_phone || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Email</span>
                  <span className="font-medium text-slate-900 break-all">
                    {selectedInvoice.client_email || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Address / GSTIN</span>
                  <span className="font-medium text-slate-900">
                    {[selectedInvoice.client_address, selectedInvoice.client_gstin]
                      .filter(Boolean)
                      .join(" • ") || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Linked Card Slug</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {selectedInvoice.linked_card_slug
                      ? `/${selectedInvoice.linked_card_slug}`
                      : "None"}
                  </span>
                </div>
              </div>

              {/* Dates & Delivery Status */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px]">
                <div>
                  <span className="text-slate-400 block font-sans">Issued</span>
                  <span className="font-semibold text-slate-900">
                    {formatInvoiceDate(selectedInvoice.issue_date)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-sans">Due</span>
                  <span className="font-semibold text-slate-900">
                    {formatInvoiceDate(selectedInvoice.due_date)}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block font-sans mb-0.5">
                    Work / Delivery Status
                  </span>
                  <select
                    aria-label="Update delivery status in drawer"
                    value={selectedInvoice.delivery_status}
                    onChange={(e) =>
                      void handleDeliveryChange(
                        selectedInvoice,
                        e.target.value as DeliveryStatus
                      )
                    }
                    className={`w-full px-2 py-1 rounded-md border font-mono text-[11px] font-semibold ${
                      DELIVERY_STYLES[selectedInvoice.delivery_status]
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

              {/* Itemized Services */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800">
                  Itemized Services ({PRIMARY_CATEGORY_LABELS[selectedInvoice.primary_service_category]})
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-mono text-[10px] uppercase">
                      <th className="py-2 px-3">Service</th>
                      <th className="py-2 px-2 text-center">Qty</th>
                      <th className="py-2 px-3 text-right">Rate</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(selectedInvoice.items ?? []).map((item, i) => (
                      <tr key={i}>
                        <td className="py-2 px-3">
                          <p className="font-medium text-slate-900">
                            {item.description}
                          </p>
                          <span className="text-[10px] text-slate-400">
                            {SERVICE_CATEGORY_LABELS[item.service_category]}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center font-mono">
                          {item.quantity}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          {formatInr(item.unit_rate)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold">
                          {formatInr(item.line_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="p-3 bg-slate-50 border-t border-slate-200 space-y-1 text-right font-mono">
                  <p className="text-slate-600">
                    Subtotal: {formatInr(selectedInvoice.subtotal)}
                    {selectedInvoice.gst_enabled
                      ? ` • GST (${selectedInvoice.gst_rate}%): ${formatInr(
                          selectedInvoice.tax_amount
                        )}`
                      : ""}
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    Total: {formatInr(selectedInvoice.total_amount)} • Paid:{" "}
                    {formatInr(selectedInvoice.advance_amount)} • Due:{" "}
                    <span className="text-amber-700">
                      {formatInr(selectedInvoice.balance_due)}
                    </span>
                  </p>
                </div>
              </div>

              {/* Record Advance, Schedule, Slug & Payment Settlement + Live UPI QR */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <p className="font-heading text-sm font-bold text-slate-900">
                  Payment, Schedule &amp; Settlement
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Advance / Paid Amount (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={advanceInput}
                      onChange={(e) => setAdvanceInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Payment Reference / UTR
                    </label>
                    <input
                      type="text"
                      value={refInput}
                      onChange={(e) => setRefInput(e.target.value)}
                      placeholder="UTR / Cash / Bank Ref"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Start / Manufacturing Date
                    </label>
                    <input
                      type="date"
                      value={startInput}
                      onChange={(e) => setStartInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Delivery Date
                    </label>
                    <input
                      type="date"
                      value={deliveryDateInput}
                      onChange={(e) => setDeliveryDateInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Linked QR / NFC Slug (Optional)
                    </label>
                    <input
                      type="text"
                      value={slugInput}
                      onChange={(e) => setSlugInput(e.target.value)}
                      placeholder="e.g. sharma-cafe"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingDrawer}
                    onClick={() => void handleSaveDrawerTracking(selectedInvoice)}
                    className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {savingDrawer && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Tracker Update</span>
                  </button>
                  {selectedInvoice.payment_status !== "paid" && (
                    <button
                      type="button"
                      onClick={() => void handlePaymentChange(selectedInvoice, "paid")}
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Mark Fully Paid
                    </button>
                  )}
                </div>

                {/* Live Balance UPI QR */}
                <div className="pt-2 border-t border-slate-200 flex items-center gap-4">
                  {selectedInvoice.balance_due <= 0 ? (
                    <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Settled — ₹0 Balance Due</span>
                    </div>
                  ) : drawerUpiUri ? (
                    <>
                      <div className="p-2 bg-white rounded-lg border border-slate-200">
                        <QrCodePreview
                          url={drawerUpiUri}
                          color="#0F172A"
                          dotStyle="square"
                          cornerStyle="square"
                          size={88}
                          showLogo={false}
                        />
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-900">
                          Scan to pay {formatInr(selectedInvoice.balance_due)}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600">
                          UPI: {drawerProfile.upi_id}
                        </p>
                      </div>
                    </>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Add your UPI ID in the Invoice Maker&apos;s Brand &amp; Payment
                      tab to generate a live balance-due UPI QR here.
                    </p>
                  )}
                </div>
              </div>

              {/* WhatsApp Reminder & Invoice Link */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSendWhatsApp(selectedInvoice)}
                  className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Send WhatsApp Reminder</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyWhatsApp(selectedInvoice)}
                  className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Reminder</span>
                </button>
                <Link
                  href={`/bills/new?id=${selectedInvoice.id}&view=invoice`}
                  className="px-3.5 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 ml-auto"
                >
                  <span>Open 3-Page Invoice / PDF</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
      {mode === "tracker" && showAddDrawer && (
        <TrackerAddJobDrawer
          userId={userId}
          brandProfile={brandProfile}
          existingClients={existingClients}
          onClose={() => setShowAddDrawer(false)}
          onCreated={(created, source) => {
            setInvoices((prev) => [created, ...prev]);
            setStorageMode(source);
            setShowAddDrawer(false);
          }}
        />
      )}
    </AppShell>
  );
}
