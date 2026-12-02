"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Printer,
  Save,
  Plus,
  Trash2,
  Loader2,
  AlertTriangle,
  Building2,
  FileSpreadsheet,
  ListChecks,
} from "lucide-react";
import {
  EMPTY_BILLING_PROFILE,
  QUICK_SERVICE_PRESETS,
  SERVICE_CATEGORY_LABELS,
  computeInvoiceTotals,
  computeLineTotal,
  createEmptyInvoice,
  formatInr,
  type BillingProfile,
  type InvoiceDocType,
  type InvoiceItemInput,
  type InvoiceRecord,
  type InvoiceStatus,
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
  initialInvoiceNumber: string;
  cardSlugs: { slug: string; business_name: string }[];
}

type EditorTab = "client" | "items" | "brand";

const ACCENT_PRESETS = ["#D4F408", "#2563EB", "#10B981", "#F59E0B"] as const;

export function InvoiceStudioClient({
  userId,
  userEmail,
  editId,
  initialInvoiceNumber,
  cardSlugs,
}: InvoiceStudioClientProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<EditorTab>("client");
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
              : createEmptyInvoice(profRes.profile).items!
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

  const liveInvoice: InvoiceRecord = useMemo(
    () => ({
      ...invoice,
      ...totals,
      brand_snapshot: profile,
      items: computedItems,
    }),
    [invoice, totals, profile, computedItems]
  );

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

  async function handleSaveInvoice() {
    if (!invoice.invoice_number.trim()) {
      showToast("Invoice number is required.", "error");
      return;
    }
    if (!invoice.client_name.trim()) {
      showToast("Client name is required.", "error");
      setActiveTab("client");
      return;
    }
    if (computedItems.every((i) => !i.description.trim())) {
      showToast("Add at least one service description.", "error");
      setActiveTab("items");
      return;
    }

    setSaving(true);
    try {
      const res = await saveInvoice(userId, liveInvoice, computedItems);
      setInvoice(res.invoice);
      setStorageMode(res.source);
      showToast(
        res.source === "supabase"
          ? `Saved ${res.invoice.invoice_number} to cloud.`
          : `Saved ${res.invoice.invoice_number} locally.`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save invoice.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell userEmail={userEmail}>
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5 space-y-5 print:p-0 print:m-0 print:max-w-none">
        {/* Top Studio Toolbar (hidden on print) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200 print:hidden">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
              <Link href="/bills" className="hover:text-slate-900">
                Bills &amp; Invoices
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-slate-800 font-semibold">
                {invoice.id ? `Edit ${invoice.invoice_number}` : "New Invoice"}
              </span>
            </div>
            <h1 className="font-heading text-2xl font-bold text-slate-900 tracking-tight">
              Invoice &amp; Billing Studio
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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

            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveInvoice()}
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{saving ? "Saving..." : "Save Invoice"}</span>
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
            {/* Editor Form Panel (hidden on print) */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden print:hidden">
              <div className="border-b border-slate-200 px-4 pt-3 flex flex-wrap gap-2 bg-slate-50/70">
                {(
                  [
                    { id: "client", label: "1. Invoice & Client", icon: FileSpreadsheet },
                    { id: "items", label: "2. Services & Tax", icon: ListChecks },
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
                        Invoice Number *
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
                        Status
                      </label>
                      <select
                        value={invoice.status}
                        onChange={(e) =>
                          setInvoice((p) => ({
                            ...p,
                            status: e.target.value as InvoiceStatus,
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900 capitalize"
                      >
                        <option value="draft">Draft</option>
                        <option value="sent">Sent</option>
                        <option value="paid">Paid</option>
                        <option value="overdue">Overdue</option>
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
                        Due Date
                      </label>
                      <input
                        type="date"
                        value={invoice.due_date}
                        onChange={(e) =>
                          setInvoice((p) => ({ ...p, due_date: e.target.value }))
                        }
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
                        Client Phone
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
                        Client Address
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
                        Client GSTIN (Optional)
                      </label>
                      <input
                        type="text"
                        value={invoice.client_gstin}
                        onChange={(e) =>
                          setInvoice((p) => ({ ...p, client_gstin: e.target.value }))
                        }
                        placeholder="Optional GSTIN"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs text-slate-900"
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

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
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
                          UPI ID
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
                />
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
