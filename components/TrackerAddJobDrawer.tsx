"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Loader2, Plus, Trash2, UserPlus, X } from "lucide-react";
import {
  DELIVERY_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRIMARY_CATEGORY_LABELS,
  QUICK_SERVICE_PRESETS,
  SERVICE_CATEGORY_LABELS,
  computeInvoiceTotals,
  computeLineTotal,
  computePaymentSummary,
  createEmptyInvoice,
  derivePrimaryServiceCategory,
  formatInr,
  generateInvoiceNumber,
  inferServiceCategory,
  type BillingProfile,
  type DeliveryStatus,
  type InvoiceItemInput,
  type InvoiceRecord,
  type PaymentStatus,
  type PrimaryServiceFilter,
  type ServiceCategory,
} from "@/lib/billing";
import { saveInvoice } from "@/lib/billing-store";
import { useToast } from "./ToastProvider";

export interface ExistingClientPreset {
  key: string;
  client_name: string;
  client_phone: string;
  client_email: string;
  client_address: string;
  client_gstin: string;
  linked_card_slug: string;
}

interface TrackerAddJobDrawerProps {
  userId: string;
  brandProfile: BillingProfile;
  existingClients: ExistingClientPreset[];
  editingInvoice?: InvoiceRecord | null;
  onClose: () => void;
  onSaved: (
    invoice: InvoiceRecord,
    source: "supabase" | "local",
    isEdit: boolean
  ) => void;
}

export function TrackerAddJobDrawer({
  userId,
  brandProfile,
  existingClients,
  editingInvoice,
  onClose,
  onSaved,
}: TrackerAddJobDrawerProps) {
  const { showToast } = useToast();
  const isEdit = Boolean(editingInvoice?.id);
  const base = useMemo(
    () =>
      editingInvoice ?? createEmptyInvoice(brandProfile, generateInvoiceNumber()),
    [editingInvoice, brandProfile]
  );

  const [selectedClientKey, setSelectedClientKey] = useState("");
  const [clientName, setClientName] = useState(base.client_name);
  const [clientPhone, setClientPhone] = useState(base.client_phone);
  const [clientEmail, setClientEmail] = useState(base.client_email);
  const [clientAddress, setClientAddress] = useState(base.client_address);
  const [clientGstin, setClientGstin] = useState(base.client_gstin);
  const [linkedSlug, setLinkedSlug] = useState(base.linked_card_slug);

  const [serviceChoice, setServiceChoice] = useState<PrimaryServiceFilter>(
    editingInvoice
      ? editingInvoice.primary_service_category === "other"
        ? "mixed"
        : editingInvoice.primary_service_category
      : "video_editing"
  );
  const [projectTitle, setProjectTitle] = useState(base.project_title);
  const [items, setItems] = useState<InvoiceItemInput[]>(() =>
    editingInvoice?.items && editingInvoice.items.length > 0
      ? editingInvoice.items
      : [
          {
            sort_order: 0,
            description: "",
            service_category: "video_editing",
            quantity: 1,
            unit_rate: 0,
            line_total: 0,
          },
        ]
  );

  const [gstEnabled, setGstEnabled] = useState(base.gst_enabled);
  const [gstRate, setGstRate] = useState(base.gst_rate || 18);
  const [advanceAmount, setAdvanceAmount] = useState(base.advance_amount || 0);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(
    editingInvoice ? base.payment_status : "unpaid"
  );
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>(
    base.delivery_status
  );
  const [startDate, setStartDate] = useState(base.start_date);
  const [deliveryDate, setDeliveryDate] = useState(base.delivery_date);
  const [paymentRef, setPaymentRef] = useState(base.payment_reference);
  const [notes, setNotes] = useState(base.notes);
  const [saving, setSaving] = useState(false);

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
        gstEnabled,
        gstRate,
        base.discount_amount || 0
      ),
    [computedItems, gstEnabled, gstRate, base.discount_amount]
  );

  const paymentSummary = useMemo(
    () => computePaymentSummary(totals.total_amount, advanceAmount, paymentStatus),
    [totals.total_amount, advanceAmount, paymentStatus]
  );

  function handleSelectExistingClient(key: string) {
    setSelectedClientKey(key);
    const found = existingClients.find((c) => c.key === key);
    if (!found) return;
    setClientName(found.client_name);
    setClientPhone(found.client_phone);
    setClientEmail(found.client_email);
    setClientAddress(found.client_address);
    setClientGstin(found.client_gstin);
    setLinkedSlug(found.linked_card_slug);
  }

  function handleServiceChoiceChange(next: PrimaryServiceFilter) {
    setServiceChoice(next);
    if (next !== "mixed") {
      setItems((prev) =>
        prev.map((item) => ({ ...item, service_category: next as ServiceCategory }))
      );
    }
  }

  function handleAdvanceChange(raw: number) {
    const val = Math.max(0, raw);
    setAdvanceAmount(val);
    const derived = computePaymentSummary(totals.total_amount, val);
    setPaymentStatus(derived.payment_status);
  }

  function handleStatusChange(next: PaymentStatus) {
    setPaymentStatus(next);
    if (next === "paid") setAdvanceAmount(totals.total_amount);
    if (next === "unpaid") setAdvanceAmount(0);
  }

  function addPreset(preset: (typeof QUICK_SERVICE_PRESETS)[number]) {
    setItems((prev) => {
      const emptyOnly =
        prev.length === 1 && !prev[0].description.trim() && prev[0].unit_rate === 0;
      const nextItem: InvoiceItemInput = {
        sort_order: emptyOnly ? 0 : prev.length,
        description: preset.description,
        service_category: preset.category,
        quantity: preset.quantity,
        unit_rate: preset.unit_rate,
        line_total: computeLineTotal(preset.quantity, preset.unit_rate),
      };
      return emptyOnly ? [nextItem] : [...prev, nextItem];
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim()) {
      showToast("Client name is required.", "error");
      return;
    }
    const validItems = computedItems.filter(
      (i) => i.description.trim().length > 0 || i.unit_rate > 0
    );
    if (validItems.length === 0) {
      showToast("Add at least one line item with description or rate.", "error");
      return;
    }

    const derivedPrimary =
      serviceChoice === "mixed"
        ? "mixed"
        : derivePrimaryServiceCategory(validItems) || serviceChoice;

    setSaving(true);
    try {
      const payload: InvoiceRecord = {
        ...base,
        invoice_number: isEdit ? base.invoice_number : generateInvoiceNumber(),
        issue_date: isEdit ? base.issue_date : startDate || base.issue_date,
        start_date: startDate,
        due_date: deliveryDate || base.due_date,
        delivery_date: deliveryDate,
        project_title: projectTitle.trim(),
        client_name: clientName.trim(),
        client_phone: clientPhone.trim(),
        client_email: clientEmail.trim(),
        client_address: clientAddress.trim(),
        client_gstin: clientGstin.trim().toUpperCase(),
        linked_card_slug: linkedSlug.trim(),
        primary_service_category: derivedPrimary,
        gst_enabled: gstEnabled,
        gst_rate: gstRate,
        discount_amount: base.discount_amount || 0,
        ...totals,
        ...paymentSummary,
        status: paymentSummary.payment_status,
        delivery_status: deliveryStatus,
        payment_reference: paymentRef.trim(),
        notes: notes.trim(),
        brand_snapshot: brandProfile,
      };

      const res = await saveInvoice(userId, payload, validItems);
      showToast(
        isEdit
          ? `Updated ${res.invoice.invoice_number} for ${clientName.trim()}.`
          : `Added job ${res.invoice.invoice_number} for ${clientName.trim()}.`
      );
      onSaved(res.invoice, res.source, isEdit);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save client job.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-lenis-prevent
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                {isEdit
                  ? `Record Payment & Edit — ${base.invoice_number}`
                  : "Add Client / Job"}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isEdit
                  ? "Update any client detail, line item, schedule, or payment settlement"
                  : "Saves directly into Supabase invoices & tracker"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add Client Drawer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 flex-1 text-xs">
          {!isEdit && existingClients.length > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-700">
                Quick Fill From Existing Client (Optional)
              </label>
              <select
                value={selectedClientKey}
                onChange={(e) => handleSelectExistingClient(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
              >
                <option value="">+ Enter a brand new client</option>
                {existingClients.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.client_name}
                    {c.client_phone ? ` (${c.client_phone})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Client Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-semibold text-slate-800">
                Client Name *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Sharma Sweets & Cafe"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-semibold text-slate-800">
                Phone / WhatsApp
              </label>
              <input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+91 98765 00000"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-semibold text-slate-800">Email</label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@business.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-semibold text-slate-800">Address</label>
              <input
                type="text"
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
                placeholder="City, State"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-semibold text-slate-800">
                GSTIN (Optional)
              </label>
              <input
                type="text"
                value={clientGstin}
                onChange={(e) => setClientGstin(e.target.value.toUpperCase())}
                placeholder="Optional GSTIN"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-semibold text-slate-800">
                Linked QR / NFC Slug (Optional)
              </label>
              <input
                type="text"
                value={linkedSlug}
                onChange={(e) => setLinkedSlug(e.target.value)}
                placeholder="e.g. sharma-cafe"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs text-slate-900"
              />
            </div>
          </div>

          {/* Service Category & Project */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <label className="block font-semibold text-slate-800">
                Service Category
              </label>
              <select
                value={serviceChoice}
                onChange={(e) =>
                  handleServiceChoiceChange(e.target.value as PrimaryServiceFilter)
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900"
              >
                {(
                  ["video_editing", "web_menu", "qr_nfc", "branding", "mixed"] as const
                ).map((k) => (
                  <option key={k} value={k}>
                    {PRIMARY_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block font-semibold text-slate-800">
                Project Title
              </label>
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="e.g. Reels Pack + QR Standees"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-800">Line Items</span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SERVICE_PRESETS.slice(0, 4).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => addPreset(p)}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[10px] font-semibold text-slate-700"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {items.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg bg-slate-50 border border-slate-200"
              >
                {serviceChoice === "mixed" && (
                  <div className="col-span-12 sm:col-span-3">
                    <select
                      aria-label="Line item service category"
                      value={item.service_category}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  service_category: e.target.value as ServiceCategory,
                                }
                              : row
                          )
                        )
                      }
                      className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white text-[11px]"
                    >
                      {Object.entries(SERVICE_CATEGORY_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div
                  className={
                    serviceChoice === "mixed"
                      ? "col-span-12 sm:col-span-4"
                      : "col-span-12 sm:col-span-6"
                  }
                >
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => {
                      const desc = e.target.value;
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                description: desc,
                                service_category:
                                  serviceChoice === "mixed"
                                    ? inferServiceCategory(desc, row.service_category)
                                    : (serviceChoice as ServiceCategory),
                              }
                            : row
                        )
                      );
                    }}
                    placeholder="Item description"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div
                  className={
                    serviceChoice === "mixed" ? "col-span-4 sm:col-span-1" : "col-span-4 sm:col-span-2"
                  }
                >
                  <span className="sm:hidden block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Qty
                  </span>
                  <input
                    type="number"
                    min={0}
                    aria-label="Item quantity"
                    value={item.quantity}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, quantity: Number(e.target.value) || 0 } : row
                        )
                      )
                    }
                    className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-mono text-center text-xs"
                  />
                </div>
                <div
                  className={
                    serviceChoice === "mixed" ? "col-span-6 sm:col-span-3" : "col-span-6 sm:col-span-3"
                  }
                >
                  <span className="sm:hidden block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Rate (₹)
                  </span>
                  <input
                    type="number"
                    min={0}
                    aria-label="Item unit rate"
                    value={item.unit_rate}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, unit_rate: Number(e.target.value) || 0 } : row
                        )
                      )
                    }
                    className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-mono text-right text-xs"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 text-right pt-4 sm:pt-0">
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)
                      )
                    }
                    aria-label="Remove line item"
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    {
                      sort_order: prev.length,
                      description: "",
                      service_category:
                        serviceChoice === "mixed"
                          ? "other"
                          : (serviceChoice as ServiceCategory),
                      quantity: 1,
                      unit_rate: 0,
                      line_total: 0,
                    },
                  ])
                }
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                />
                <span>Include GST</span>
                {gstEnabled && (
                  <input
                    type="number"
                    min={0}
                    max={28}
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value) || 0)}
                    className="w-12 px-1.5 py-0.5 rounded border border-slate-300 font-mono text-center"
                  />
                )}
              </label>
            </div>
          </div>

          {/* Financials, Statuses & Dates */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 font-mono">
              <div className="flex flex-wrap items-center gap-4">
                <span>
                  Total:{" "}
                  <strong className="text-slate-900">
                    {formatInr(totals.total_amount)}
                  </strong>
                </span>
                <span>
                  Balance Due:{" "}
                  <strong
                    className={
                      paymentSummary.balance_due > 0
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }
                  >
                    {formatInr(paymentSummary.balance_due)}
                  </strong>
                </span>
              </div>
              {paymentSummary.payment_status !== "paid" && (
                <button
                  type="button"
                  onClick={() => handleStatusChange("paid")}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-sans text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Fully Paid</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Advance Paid (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={advanceAmount}
                  onChange={(e) => handleAdvanceChange(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Payment Status
                </label>
                <select
                  value={paymentSummary.payment_status}
                  onChange={(e) => handleStatusChange(e.target.value as PaymentStatus)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  {(["unpaid", "advance_paid", "paid", "overdue"] as const).map((k) => (
                    <option key={k} value={k}>
                      {PAYMENT_STATUS_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Manufacturing / Delivery Status
                </label>
                <select
                  value={deliveryStatus}
                  onChange={(e) => setDeliveryStatus(e.target.value as DeliveryStatus)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  {Object.entries(DELIVERY_STATUS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Payment Ref / UTR (Optional)
                </label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="UPI Ref / Bank Note"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Start / Manufacturing Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Delivery / Due Date
                </label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="block font-semibold text-slate-700">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Delivery notes, client instructions, or milestone details"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-white sticky bottom-0 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {saving
                ? "Saving..."
                : isEdit
                ? "Save Payment & Changes"
                : "Save Client & Job"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
