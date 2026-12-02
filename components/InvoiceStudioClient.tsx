"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Printer,
  Plus,
  Trash2,
  Loader2,
  AlertTriangle,
  Building2,
  FileSpreadsheet,
  ListChecks,
  CheckCircle2,
  MessageSquare,
  Copy,
  Pencil,
  Save,
} from "lucide-react";
import {
  DELIVERY_STATUS_LABELS,
  EMPTY_BILLING_PROFILE,
  PAYMENT_STATUS_LABELS,
  QUICK_SERVICE_PRESETS,
  SERVICE_CATEGORY_LABELS,
  buildWhatsAppSummary,
  computeInvoiceTotals,
  computeLineTotal,
  computePaymentSummary,
  createEmptyInvoice,
  derivePrimaryServiceCategory,
  formatInr,
  generateInvoiceNumber,
  type BillingProfile,
  type DeliveryStatus,
  type InvoiceDocType,
  type InvoiceItemInput,
  type InvoiceRecord,
  type PaymentStatus,
  type ServiceCategory,
} from "@/lib/billing";
import {
  loadBillingProfile,
  loadInvoiceById,
  saveBillingProfile,
  saveInvoice,
} from "@/lib/billing-store";
import { TEMPLATE_LIST, getInvoiceTemplate } from "./billing/templates/registry";
import { AppShell } from "./AppShell";
import { LogoUploader } from "./LogoUploader";
import { useToast } from "./ToastProvider";

interface InvoiceStudioClientProps {
  userId: string;
  userEmail: string;
  editId?: string;
  initialViewMode?: "edit" | "invoice";
  initialInvoiceNumber: string;
  cardSlugs: { slug: string; business_name: string }[];
}

type EditorTab = "client" | "items" | "brand";
type UpiQrMode = "balance" | "half_advance" | "custom";

const ACCENT_PRESETS = ["#D4F408", "#2563EB", "#10B981", "#F59E0B"] as const;

export function InvoiceStudioClient({
  userId,
  userEmail,
  editId,
  initialViewMode = "edit",
  initialInvoiceNumber,
  cardSlugs,
}: InvoiceStudioClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<EditorTab>("client");
  const [viewMode, setViewMode] = useState<"edit" | "invoice">(initialViewMode);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("supabase");

  const [profile, setProfile] = useState<BillingProfile>(EMPTY_BILLING_PROFILE);
  const [invoice, setInvoice] = useState<InvoiceRecord>(() =>
    createEmptyInvoice(EMPTY_BILLING_PROFILE, initialInvoiceNumber)
  );
  const [items, setItems] = useState<InvoiceItemInput[]>(
    () =>
      createEmptyInvoice(EMPTY_BILLING_PROFILE, initialInvoiceNumber).items ??
      []
  );
  const [upiQrMode, setUpiQrMode] = useState<UpiQrMode>("balance");
  const [customUpiAmount, setCustomUpiAmount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      const profRes = await loadBillingProfile(userId);
      if (!active) return;
      setProfile(profRes.profile);
      setStorageMode(profRes.source);

      if (editId) {
        const invRes = await loadInvoiceById(userId, editId);
        if (!active) return;
        if (invRes.invoice) {
          setInvoice(invRes.invoice);
          setItems(
            invRes.invoice.items && invRes.invoice.items.length > 0
              ? invRes.invoice.items
              : createEmptyInvoice(profRes.profile, initialInvoiceNumber).items!
          );
          if (invRes.invoice.brand_snapshot?.brand_name) {
            setProfile({
              ...profRes.profile,
              ...invRes.invoice.brand_snapshot,
            });
          }
          setStorageMode(invRes.source);
        }
      } else {
        const fresh = createEmptyInvoice(profRes.profile, initialInvoiceNumber);
        setInvoice(fresh);
        setItems(fresh.items ?? []);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [userId, editId, initialInvoiceNumber]);

  const computedItems = useMemo(
    () =>
      items.map((item, idx) => ({
        ...item,
        sort_order: idx,
        line_total: computeLineTotal(item.quantity, item.unit_rate),
      })),
    [items]
  );

  const totals = useMemo(
    () =>
      computeInvoiceTotals(
        computedItems,
        invoice.gst_enabled,
        invoice.gst_rate,
        invoice.discount_amount
      ),
    [computedItems, invoice.gst_enabled, invoice.gst_rate, invoice.discount_amount]
  );

  const paymentSummary = useMemo(
    () =>
      computePaymentSummary(
        totals.total_amount,
        invoice.advance_amount,
        invoice.payment_status
      ),
    [totals.total_amount, invoice.advance_amount, invoice.payment_status]
  );

  const primaryCategory = useMemo(
    () => derivePrimaryServiceCategory(computedItems),
    [computedItems]
  );

  const liveInvoice: InvoiceRecord = useMemo(
    () => ({
      ...invoice,
      ...totals,
      ...paymentSummary,
      status: paymentSummary.payment_status,
      primary_service_category: primaryCategory,
      brand_snapshot: profile,
      items: computedItems,
    }),
    [invoice, totals, paymentSummary, primaryCategory, profile, computedItems]
  );

  const activeUpiQrAmount = useMemo(() => {
    if (liveInvoice.balance_due <= 0) return 0;
    if (upiQrMode === "half_advance") {
      return Math.round(liveInvoice.total_amount * 0.5 * 100) / 100;
    }
    if (upiQrMode === "custom") {
      return Math.max(0, customUpiAmount);
    }
    return liveInvoice.balance_due;
  }, [liveInvoice.balance_due, liveInvoice.total_amount, upiQrMode, customUpiAmount]);

  const templateDef = getInvoiceTemplate(invoice.template_id);
  const TemplateComponent = templateDef.Component;

  function addPresetItem(preset: (typeof QUICK_SERVICE_PRESETS)[number]) {
    setItems((prev) => {
      const emptyOnly =
        prev.length === 1 && !prev[0].description.trim() && prev[0].unit_rate === 0;
      const next: InvoiceItemInput = {
        sort_order: emptyOnly ? 0 : prev.length,
        description: preset.description,
        service_category: preset.category,
        quantity: preset.quantity,
        unit_rate: preset.unit_rate,
        line_total: computeLineTotal(preset.quantity, preset.unit_rate),
      };
      return emptyOnly ? [next] : [...prev, next];
    });
  }

  function updateItem(idx: number, patch: Partial<InvoiceItemInput>) {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  }

  function removeItem(idx: number) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  function handlePaymentStatusChange(next: PaymentStatus) {
    setInvoice((prev) => {
      if (next === "paid") {
        return {
          ...prev,
          payment_status: "paid",
          advance_amount: totals.total_amount,
        };
      }
      if (next === "unpaid") {
        return { ...prev, payment_status: "unpaid", advance_amount: 0 };
      }
      return { ...prev, payment_status: next };
    });
  }

  async function handleCopyWhatsApp() {
    const text = buildWhatsAppSummary(liveInvoice, computedItems, profile);
    try {
      await navigator.clipboard.writeText(text);
      showToast("WhatsApp invoice summary copied!");
    } catch {
      showToast("Could not copy to clipboard.", "error");
    }
  }

  function handleOpenWhatsApp() {
    const text = buildWhatsAppSummary(liveInvoice, computedItems, profile);
    const digits = invoice.client_phone.replace(/[^\d]/g, "");
    const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
    window.open(`${base}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  async function handleSaveBrandProfile() {
    setSavingBrand(true);
    try {
      const res = await saveBillingProfile(userId, profile);
      setProfile(res.profile);
      setStorageMode(res.source);
      showToast(
        res.source === "supabase"
          ? "Brand & payment profile saved to cloud."
          : "Brand profile saved locally."
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save brand profile.",
        "error"
      );
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleGenerateBill() {
    if (!invoice.client_name.trim()) {
      showToast("Client name is required.", "error");
      setViewMode("edit");
      setActiveTab("client");
      return;
    }
    if (computedItems.every((i) => !i.description.trim())) {
      showToast("Add at least one service description.", "error");
      setViewMode("edit");
      setActiveTab("items");
      return;
    }

    const assignedNumber = invoice.invoice_number.trim() || generateInvoiceNumber();
    const toSave: InvoiceRecord = {
      ...liveInvoice,
      invoice_number: assignedNumber,
    };

    setSaving(true);
    try {
      const res = await saveInvoice(userId, toSave, computedItems);
      setInvoice(res.invoice);
      setStorageMode(res.source);
      setViewMode("invoice");
      if (res.invoice.id) {
        router.replace(`/bills/new?id=${res.invoice.id}&view=invoice`);
      }
      showToast(
        res.source === "supabase"
          ? `Bill ${res.invoice.invoice_number} generated & saved!`
          : `Bill ${res.invoice.invoice_number} saved locally!`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to generate bill.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell userEmail={userEmail}>
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5 space-y-5 print:p-0 print:m-0 print:max-w-none">
        {/* Top Studio Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200 print:hidden">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
              <Link href="/bills" className="hover:text-slate-900">
                Bills &amp; Invoices
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-slate-800 font-semibold">
                {invoice.id ? invoice.invoice_number : "New Invoice"}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-heading text-2xl font-bold text-slate-900 tracking-tight">
                {viewMode === "invoice"
                  ? `Generated Bill — ${liveInvoice.invoice_number}`
                  : "Invoice & Billing Studio"}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 font-mono text-[10px] font-semibold text-slate-700">
                {PAYMENT_STATUS_LABELS[liveInvoice.payment_status]}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "invoice" ? (
              <button
                type="button"
                onClick={() => setViewMode("edit")}
                className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Details</span>
              </button>
            ) : (
              <select
                aria-label="Select invoice template"
                value={invoice.template_id}
                onChange={(e) =>
                  setInvoice((prev) => ({ ...prev, template_id: e.target.value }))
                }
                className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:border-[#2563EB] focus:outline-none"
              >
                {TEMPLATE_LIST.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    Template: {tpl.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => void handleCopyWhatsApp()}
              className="px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Send WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF (3 Pages)</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleGenerateBill()}
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>
                {saving
                  ? "Generating..."
                  : invoice.id
                  ? "Update & View Bill"
                  : "Generate Bill"}
              </span>
            </button>
          </div>
        </div>

        {storageMode === "local" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-start gap-2.5 text-xs text-amber-900 print:hidden">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Local fallback active — run{" "}
              <code className="font-mono font-semibold">
                supabase-billing-setup.sql
              </code>{" "}
              in Supabase SQL Editor to store billing profiles &amp; invoices in
              the cloud.
            </span>
          </div>
        )}

        {loading ? (
          <div className="py-20 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading billing studio...</span>
          </div>
        ) : (
          <>
            {/* Editor Form Panel (hidden in Generated Invoice View and on print) */}
            {viewMode === "edit" && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden print:hidden">
                <div className="border-b border-slate-200 px-4 pt-3 flex flex-wrap gap-2 bg-slate-50/70">
                  {(
                    [
                      { id: "client", label: "1. Client, Dates & Status", icon: FileSpreadsheet },
                      { id: "items", label: "2. Services, Advance & UPI QR", icon: ListChecks },
                      { id: "brand", label: "3. Brand & Payment", icon: Building2 },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-2 rounded-t-lg text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition-colors ${
                          active
                            ? "bg-white text-[#2563EB] border-[#2563EB]"
                            : "text-slate-600 border-transparent hover:text-slate-900"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-5">
                  {activeTab === "client" && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Document Type
                        </label>
                        <select
                          value={invoice.doc_type}
                          onChange={(e) =>
                            setInvoice((p) => ({
                              ...p,
                              doc_type: e.target.value as InvoiceDocType,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900"
                        >
                          <option value="INVOICE">INVOICE</option>
                          <option value="ESTIMATE">ESTIMATE</option>
                          <option value="RECEIPT">RECEIPT</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Invoice Number (Auto if blank)
                        </label>
                        <input
                          type="text"
                          value={invoice.invoice_number}
                          onChange={(e) =>
                            setInvoice((p) => ({ ...p, invoice_number: e.target.value }))
                          }
                          placeholder="INV-2026-001"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Delivery / Manufacturing Status
                        </label>
                        <select
                          value={invoice.delivery_status}
                          onChange={(e) =>
                            setInvoice((p) => ({
                              ...p,
                              delivery_status: e.target.value as DeliveryStatus,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900"
                        >
                          {Object.entries(DELIVERY_STATUS_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Issue Date
                        </label>
                        <input
                          type="date"
                          value={invoice.issue_date}
                          onChange={(e) =>
                            setInvoice((p) => ({ ...p, issue_date: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Start / Manufacturing Date
                        </label>
                        <input
                          type="date"
                          value={invoice.start_date}
                          onChange={(e) =>
                            setInvoice((p) => ({ ...p, start_date: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Delivery / Due Date
                        </label>
                        <input
                          type="date"
                          value={invoice.delivery_date}
                          onChange={(e) =>
                            setInvoice((p) => ({
                              ...p,
                              delivery_date: e.target.value,
                              due_date: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Client Name *
                        </label>
                        <input
                          type="text"
                          value={invoice.client_name}
                          onChange={(e) =>
                            setInvoice((p) => ({ ...p, client_name: e.target.value }))
                          }
                          placeholder="e.g. Sharma Sweets & Cafe"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Client Phone (WhatsApp)
                        </label>
                        <input
                          type="text"
                          value={invoice.client_phone}
                          onChange={(e) =>
                            setInvoice((p) => ({ ...p, client_phone: e.target.value }))
                          }
                          placeholder="+91 98765 00000"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Client Email
                        </label>
                        <input
                          type="email"
                          value={invoice.client_email}
                          onChange={(e) =>
                            setInvoice((p) => ({ ...p, client_email: e.target.value }))
                          }
                          placeholder="client@business.com"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Project Title
                        </label>
                        <input
                          type="text"
                          value={invoice.project_title}
                          onChange={(e) =>
                            setInvoice((p) => ({ ...p, project_title: e.target.value }))
                          }
                          placeholder="e.g. Website, Menu & NFC Package"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Client Address &amp; GSTIN
                        </label>
                        <input
                          type="text"
                          value={invoice.client_address}
                          onChange={(e) =>
                            setInvoice((p) => ({ ...p, client_address: e.target.value }))
                          }
                          placeholder="City, State"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Linked QR/NFC Slug (Optional)
                        </label>
                        <select
                          value={invoice.linked_card_slug}
                          onChange={(e) =>
                            setInvoice((p) => ({
                              ...p,
                              linked_card_slug: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs text-slate-900"
                        >
                          <option value="">None</option>
                          {cardSlugs.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              /{c.slug} — {c.business_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {activeTab === "items" && (
                    <div className="space-y-4">
                      {/* Quick Presets */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-500 mr-1">
                          Quick Add:
                        </span>
                        {QUICK_SERVICE_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => addPresetItem(preset)}
                            className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-[11px] font-semibold transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      {/* Line Item Rows */}
                      <div className="space-y-2.5">
                        {computedItems.map((item, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                          >
                            <div className="col-span-12 sm:col-span-3">
                              <select
                                aria-label="Service category"
                                value={item.service_category}
                                onChange={(e) =>
                                  updateItem(idx, {
                                    service_category: e.target.value as ServiceCategory,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800"
                              >
                                {Object.entries(SERVICE_CATEGORY_LABELS).map(
                                  ([val, lbl]) => (
                                    <option key={val} value={val}>
                                      {lbl}
                                    </option>
                                  )
                                )}
                              </select>
                            </div>

                            <div className="col-span-12 sm:col-span-4">
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) =>
                                  updateItem(idx, { description: e.target.value })
                                }
                                placeholder="Service description (e.g. Menu Design)"
                                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-900"
                              />
                            </div>

                            <div className="col-span-4 sm:col-span-1">
                              <input
                                type="number"
                                min={0}
                                step="1"
                                aria-label="Quantity"
                                value={item.quantity}
                                onChange={(e) =>
                                  updateItem(idx, {
                                    quantity: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-2 py-1.5 rounded-md border border-slate-300 bg-white font-mono text-xs text-center text-slate-900"
                              />
                            </div>

                            <div className="col-span-4 sm:col-span-2">
                              <input
                                type="number"
                                min={0}
                                step="1"
                                aria-label="Unit rate INR"
                                value={item.unit_rate}
                                onChange={(e) =>
                                  updateItem(idx, {
                                    unit_rate: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white font-mono text-xs text-right text-slate-900"
                              />
                            </div>

                            <div className="col-span-3 sm:col-span-1 text-right font-mono text-xs font-bold text-slate-900">
                              {formatInr(item.line_total)}
                            </div>

                            <div className="col-span-1 text-right">
                              <button
                                type="button"
                                onClick={() => removeItem(idx)}
                                aria-label="Remove line item"
                                className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => [
                              ...prev,
                              {
                                sort_order: prev.length,
                                description: "",
                                service_category: "video_editing",
                                quantity: 1,
                                unit_rate: 0,
                                line_total: 0,
                              },
                            ])
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-slate-800 inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Line Item</span>
                        </button>

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={invoice.gst_enabled}
                              onChange={(e) =>
                                setInvoice((p) => ({
                                  ...p,
                                  gst_enabled: e.target.checked,
                                }))
                              }
                              className="rounded border-slate-300"
                            />
                            <span className="font-semibold text-slate-800">
                              Apply GST
                            </span>
                          </label>

                          {invoice.gst_enabled && (
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-500">Rate %</span>
                              <input
                                type="number"
                                min={0}
                                max={28}
                                value={invoice.gst_rate}
                                onChange={(e) =>
                                  setInvoice((p) => ({
                                    ...p,
                                    gst_rate: Number(e.target.value) || 0,
                                  }))
                                }
                                className="w-16 px-2 py-1 rounded border border-slate-300 font-mono text-xs text-center"
                              />
                            </div>
                          )}

                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-500">Discount (₹)</span>
                            <input
                              type="number"
                              min={0}
                              value={invoice.discount_amount}
                              onChange={(e) =>
                                setInvoice((p) => ({
                                  ...p,
                                  discount_amount: Number(e.target.value) || 0,
                                }))
                              }
                              className="w-24 px-2 py-1 rounded border border-slate-300 font-mono text-xs text-right"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Advance Paid, Payment Status & Dynamic UPI QR Target */}
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-slate-700">
                            Advance / Paid (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={invoice.advance_amount}
                            onChange={(e) =>
                              setInvoice((p) => ({
                                ...p,
                                advance_amount: Number(e.target.value) || 0,
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-900"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-slate-700">
                            Payment Status
                          </label>
                          <select
                            value={liveInvoice.payment_status}
                            onChange={(e) =>
                              handlePaymentStatusChange(e.target.value as PaymentStatus)
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                          >
                            {Object.entries(PAYMENT_STATUS_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-slate-700">
                            UPI Payment QR Amount
                          </label>
                          <select
                            value={upiQrMode}
                            onChange={(e) => setUpiQrMode(e.target.value as UpiQrMode)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                          >
                            <option value="balance">
                              Balance Due ({formatInr(liveInvoice.balance_due)})
                            </option>
                            <option value="half_advance">
                              50% Advance ({formatInr(liveInvoice.total_amount * 0.5)})
                            </option>
                            <option value="custom">Custom Request ₹</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          {upiQrMode === "custom" ? (
                            <>
                              <label className="block text-[11px] font-semibold text-slate-700">
                                Custom UPI QR (₹)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={customUpiAmount}
                                onChange={(e) =>
                                  setCustomUpiAmount(Number(e.target.value) || 0)
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                              />
                            </>
                          ) : (
                            <>
                              <span className="block text-[11px] font-semibold text-slate-700">
                                Remaining Balance Due
                              </span>
                              <div className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-xs font-bold text-slate-900">
                                {formatInr(liveInvoice.balance_due)}
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Payment Reference / UTR (Optional)
                          </label>
                          <input
                            type="text"
                            value={invoice.payment_reference}
                            onChange={(e) =>
                              setInvoice((p) => ({
                                ...p,
                                payment_reference: e.target.value,
                              }))
                            }
                            placeholder="e.g. UPI Ref #432198765"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs text-slate-900"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Extra Invoice Notes (Optional)
                          </label>
                          <input
                            type="text"
                            value={invoice.notes}
                            onChange={(e) =>
                              setInvoice((p) => ({ ...p, notes: e.target.value }))
                            }
                            placeholder="e.g. All deliverables shared digitally via Google Drive."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "brand" && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Your Brand / Studio Name
                          </label>
                          <input
                            type="text"
                            value={profile.brand_name}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, brand_name: e.target.value }))
                            }
                            placeholder="e.g. Studio North"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Tagline
                          </label>
                          <input
                            type="text"
                            value={profile.tagline}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, tagline: e.target.value }))
                            }
                            placeholder="e.g. CREATIVE AGENCY"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Accent Highlight Color
                          </label>
                          <div className="flex items-center gap-2">
                            {ACCENT_PRESETS.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() =>
                                  setProfile((p) => ({ ...p, accent_color: hex }))
                                }
                                className={`w-7 h-7 rounded-full border-2 ${
                                  profile.accent_color.toUpperCase() === hex
                                    ? "border-slate-900 scale-110"
                                    : "border-slate-200"
                                }`}
                                style={{ backgroundColor: hex }}
                                aria-label={`Select accent ${hex}`}
                              />
                            ))}
                            <input
                              type="color"
                              value={profile.accent_color || "#D4F408"}
                              onChange={(e) =>
                                setProfile((p) => ({
                                  ...p,
                                  accent_color: e.target.value,
                                }))
                              }
                              className="w-8 h-8 rounded border border-slate-300 cursor-pointer p-0.5"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Studio Logo (Uploaded to Supabase Storage)
                        </label>
                        <LogoUploader
                          value={profile.logo_url}
                          onChange={(url) =>
                            setProfile((p) => ({ ...p, logo_url: url }))
                          }
                          userId={userId}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Contact Email
                          </label>
                          <input
                            type="email"
                            value={profile.contact_email}
                            onChange={(e) =>
                              setProfile((p) => ({
                                ...p,
                                contact_email: e.target.value,
                              }))
                            }
                            placeholder="hello@yourstudio.com"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Phone
                          </label>
                          <input
                            type="text"
                            value={profile.phone}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, phone: e.target.value }))
                            }
                            placeholder="+91 98765 43210"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Website
                          </label>
                          <input
                            type="text"
                            value={profile.website}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, website: e.target.value }))
                            }
                            placeholder="www.yourstudio.com"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            UPI ID (Enables Live UPI QR)
                          </label>
                          <input
                            type="text"
                            value={profile.upi_id}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, upi_id: e.target.value }))
                            }
                            placeholder="studio@upi"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Bank Name
                          </label>
                          <input
                            type="text"
                            value={profile.bank_name}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, bank_name: e.target.value }))
                            }
                            placeholder="Bank Name"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Account Number
                          </label>
                          <input
                            type="text"
                            value={profile.account_number}
                            onChange={(e) =>
                              setProfile((p) => ({
                                ...p,
                                account_number: e.target.value,
                              }))
                            }
                            placeholder="0000 0000 0000"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            IFSC Code
                          </label>
                          <input
                            type="text"
                            value={profile.ifsc}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, ifsc: e.target.value }))
                            }
                            placeholder="SBIN0000000"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Cover Pillars (comma separated)
                          </label>
                          <input
                            type="text"
                            value={profile.cover_pillars.join(", ")}
                            onChange={(e) =>
                              setProfile((p) => ({
                                ...p,
                                cover_pillars: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-800">
                            Default Terms (one per line)
                          </label>
                          <textarea
                            rows={3}
                            value={profile.default_terms.join("\n")}
                            onChange={(e) =>
                              setProfile((p) => ({
                                ...p,
                                default_terms: e.target.value.split("\n"),
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-slate-800">
                          Back Panel Service Tiles (6 tiles)
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {profile.service_tiles.slice(0, 6).map((tile, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50"
                            >
                              <select
                                value={tile.icon}
                                onChange={(e) =>
                                  setProfile((p) => ({
                                    ...p,
                                    service_tiles: p.service_tiles.map((t, i) =>
                                      i === idx ? { ...t, icon: e.target.value } : t
                                    ),
                                  }))
                                }
                                className="px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                              >
                                <option value="video">Video</option>
                                <option value="code">Web</option>
                                <option value="utensils">Menu</option>
                                <option value="qr">QR/NFC</option>
                                <option value="layers">Brand</option>
                                <option value="megaphone">Social</option>
                                <option value="sparkles">Custom</option>
                              </select>
                              <input
                                type="text"
                                value={tile.label}
                                onChange={(e) =>
                                  setProfile((p) => ({
                                    ...p,
                                    service_tiles: p.service_tiles.map((t, i) =>
                                      i === idx ? { ...t, label: e.target.value } : t
                                    ),
                                  }))
                                }
                                className="flex-1 px-2 py-1 rounded border border-slate-300 bg-white text-xs min-w-0"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingBrand}
                          onClick={() => void handleSaveBrandProfile()}
                          className="px-4 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          {savingBrand ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>Save Brand Profile for Future Invoices</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Live Tri-Fold Preview Stage */}
            <div className="space-y-2 print:space-y-0">
              <div className="flex items-center justify-between text-xs text-slate-500 print:hidden">
                <span>
                  Live Preview — <strong className="text-slate-800">{templateDef.name}</strong>
                </span>
                <span className="font-mono text-[11px]">
                  Tip: Print / Save PDF exports 3 separate portrait A4 pages
                </span>
              </div>
              <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
                <TemplateComponent
                  invoice={liveInvoice}
                  items={computedItems}
                  profile={profile}
                  upiQrAmount={activeUpiQrAmount}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
