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
} from "lucide-react";
import {
  formatInr,
  formatInvoiceDate,
  type InvoiceRecord,
  type InvoiceStatus,
} from "@/lib/billing";
import {
  deleteInvoiceById,
  loadInvoices,
  updateInvoiceStatus,
} from "@/lib/billing-store";
import { AppShell } from "./AppShell";
import { useToast } from "./ToastProvider";

interface BillsListClientProps {
  userId: string;
  userEmail: string;
}

type StatusFilter = "all" | InvoiceStatus;

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  sent: "bg-blue-50 text-blue-700 border-blue-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  overdue: "bg-rose-50 text-rose-700 border-rose-200",
};

export function BillsListClient({ userId, userEmail }: BillsListClientProps) {
  const { showToast } = useToast();
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("supabase");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const res = await loadInvoices(userId);
      if (!active) return;
      setInvoices(res.invoices);
      setStorageMode(res.source);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  const stats = useMemo(() => {
    const totalCount = invoices.length;
    const totalBilled = invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const paidAmount = invoices
      .filter((i) => i.status === "paid")
      .reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const unpaidAmount = Math.max(0, totalBilled - paidAmount);
    return { totalCount, totalBilled, paidAmount, unpaidAmount };
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoice_number.toLowerCase().includes(q) ||
        inv.client_name.toLowerCase().includes(q) ||
        inv.project_title.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  async function handleStatusChange(inv: InvoiceRecord, nextStatus: InvoiceStatus) {
    if (!inv.id) return;
    setInvoices((prev) =>
      prev.map((i) => (i.id === inv.id ? { ...i, status: nextStatus } : i))
    );
    await updateInvoiceStatus(userId, inv.id, nextStatus);
    showToast(`Marked ${inv.invoice_number} as ${nextStatus}.`);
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
      showToast(`Deleted ${inv.invoice_number}.`);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <AppShell
      userEmail={userEmail}
      searchQuery={search}
      onSearchChange={setSearch}
    >
      <div className="p-4 sm:p-6 max-w-[1540px] mx-auto space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700 font-mono text-[10px] font-semibold uppercase tracking-wide">
                Billing &amp; Invoices
              </span>
              <span className="text-slate-500 text-xs flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Isolated From QR Fleet
              </span>
            </div>
            <h1 className="font-heading text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight">
              Client Invoices &amp; Estimates
            </h1>
            <p className="text-sm text-slate-500 max-w-2xl">
              Generate branded tri-fold invoices for video editing, websites,
              menus, and NFC/QR packages in INR.
            </p>
          </div>

          <Link
            href="/bills/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Create New Invoice</span>
          </Link>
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
                Saved Invoices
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
                Collected (Paid)
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-[#10B981] flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="font-heading text-2xl font-bold text-emerald-700">
                {formatInr(stats.paidAmount)}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Pending / Unpaid
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="font-heading text-2xl font-bold text-slate-900">
                {formatInr(stats.unpaidAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Invoices Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg w-fit">
              {(["all", "draft", "sent", "paid", "overdue"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1 rounded-md text-xs capitalize transition-all ${
                      statusFilter === tab
                        ? "bg-white text-slate-900 font-semibold shadow-xs"
                        : "text-slate-600 hover:text-slate-900 font-medium"
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by invoice #, client, project..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none transition-all"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading invoices...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
                <Receipt className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-heading text-base font-bold text-slate-900">
                  {invoices.length === 0
                    ? "No invoices created yet"
                    : "No matching invoices"}
                </h2>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Create your first tri-fold agency invoice with custom branding,
                  INR line items, and one-click PDF print.
                </p>
              </div>
              <Link
                href="/bills/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Create First Invoice</span>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-mono text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-4 font-semibold">Invoice #</th>
                    <th className="py-2.5 px-4 font-semibold">Client &amp; Project</th>
                    <th className="py-2.5 px-4 font-semibold">Dates</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Total (INR)</th>
                    <th className="py-2.5 px-4 text-center font-semibold">Status</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filtered.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {inv.invoice_number}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[9px] text-slate-600 font-semibold">
                            {inv.doc_type}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[13px] font-semibold text-slate-900">
                          {inv.client_name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[240px]">
                          {inv.project_title || "General project"}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        <p>{formatInvoiceDate(inv.issue_date)}</p>
                        {inv.due_date && (
                          <p className="text-slate-400">
                            Due {formatInvoiceDate(inv.due_date)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {formatInr(inv.total_amount)}
                        </p>
                        {inv.gst_enabled && (
                          <p className="text-[10px] text-slate-400">
                            incl. {inv.gst_rate}% GST
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <select
                          aria-label={`Status for ${inv.invoice_number}`}
                          value={inv.status}
                          onChange={(e) =>
                            void handleStatusChange(
                              inv,
                              e.target.value as InvoiceStatus
                            )
                          }
                          className={`px-2 py-1 rounded-full border font-mono text-[11px] font-semibold capitalize cursor-pointer focus:outline-none ${
                            STATUS_STYLES[inv.status]
                          }`}
                        >
                          <option value="draft">draft</option>
                          <option value="sent">sent</option>
                          <option value="paid">paid</option>
                          <option value="overdue">overdue</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/bills/new?id=${inv.id}`}
                            className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <span>Edit / PDF</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                          <button
                            type="button"
                            disabled={deletingId === inv.id}
                            onClick={() => void handleDelete(inv)}
                            title="Delete Invoice"
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            {deletingId === inv.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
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
      </div>
    </AppShell>
  );
}
