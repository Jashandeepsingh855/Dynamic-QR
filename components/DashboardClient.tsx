"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Nfc,
  Flame,
  Trophy,
  Activity,
  PlusCircle,
  Search,
  Copy,
  Check,
  ExternalLink,
  Download,
  Trash2,
  Pencil,
  Loader2,
  X,
} from "lucide-react";
import { Card } from "@/lib/types";
import { computeDashboardStats } from "@/lib/cards";
import {
  computeMonthlySalesBreakdown,
  computeServicePendingSummary,
  formatInr,
  formatInvoiceDate,
  type InvoiceRecord,
} from "@/lib/billing";
import { loadInvoices } from "@/lib/billing-store";
import { createClient } from "@/lib/supabase/client";
import { downloadPrintReadyQrPng } from "@/lib/qr";
import { useOrigin } from "@/lib/useOrigin";
import { AppShell } from "./AppShell";
import { QrCodePreview } from "./QrCodePreview";
import { EditCardModal } from "./EditCardModal";
import { useToast } from "./ToastProvider";

interface DashboardClientProps {
  initialCards: Card[];
  userId: string;
  userEmail: string;
}

type StatusFilter = "all" | "active" | "paused";

export function DashboardClient({
  initialCards,
  userId,
  userEmail,
}: DashboardClientProps) {
  const { showToast } = useToast();
  const [cards, setCards] = useState<Card[]>(initialCards);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);
  const [previewCard, setPreviewCard] = useState<Card | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);

  useEffect(() => {
    let active = true;
    void loadInvoices(userId).then((res) => {
      if (active) setInvoices(res.invoices);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const servicePending = useMemo(
    () => computeServicePendingSummary(invoices),
    [invoices]
  );
  const latestMonth = useMemo(
    () => computeMonthlySalesBreakdown(invoices)[0] ?? null,
    [invoices]
  );

  useEffect(() => {
    if (!previewCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewCard(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewCard]);

  const origin = useOrigin();

  const displayHost = origin.replace(/^https?:\/\//, "");

  const stats = useMemo(() => computeDashboardStats(cards), [cards]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((card) => {
      if (statusFilter === "active" && !card.is_active) return false;
      if (statusFilter === "paused" && card.is_active) return false;
      if (!q) return true;
      return (
        card.business_name.toLowerCase().includes(q) ||
        card.slug.toLowerCase().includes(q) ||
        (card.client_phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [cards, search, statusFilter]);

  async function handleCopyLink(card: Card) {
    const url = `${origin}/${card.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(card.id);
      showToast(`Copied NFC link: ${displayHost}/${card.slug}`);
      setTimeout(() => setCopiedId((prev) => (prev === card.id ? null : prev)), 1800);
    } catch {
      showToast("Could not copy to clipboard.", "error");
    }
  }

  async function handleToggleActive(card: Card) {
    const nextActive = !card.is_active;
    setCards((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, is_active: nextActive } : c))
    );

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("cards")
        .update({ is_active: nextActive })
        .eq("id", card.id)
        .eq("user_id", userId);
      if (error) throw error;
      showToast(
        nextActive
          ? `${card.business_name} is now Active.`
          : `${card.business_name} paused.`
      );
    } catch (err) {
      setCards((prev) =>
        prev.map((c) =>
          c.id === card.id ? { ...c, is_active: card.is_active } : c
        )
      );
      showToast(
        err instanceof Error ? err.message : "Failed to update status.",
        "error"
      );
    }
  }

  async function handleDownloadQr(card: Card) {
    setDownloadingId(card.id);
    try {
      await downloadPrintReadyQrPng({
        url: `${origin}/${card.slug}`,
        qrColor: card.qr_color || "#0F172A",
        logoUrl: card.logo_url,
        labelText: card.qr_label || `Review ${card.business_name}`,
        slug: card.slug,
      });
      showToast(`Downloaded 1000×1200px PNG for ${card.business_name}.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to export QR PNG.",
        "error"
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDelete(card: Card) {
    if (
      !window.confirm(
        `Delete "${card.business_name}" (/${card.slug})? Existing physical NFC cards pointing to this slug will stop redirecting.`
      )
    ) {
      return;
    }

    setDeletingId(card.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("cards")
        .delete()
        .eq("id", card.id)
        .eq("user_id", userId);
      if (error) throw error;
      setCards((prev) => prev.filter((c) => c.id !== card.id));
      showToast(`Deleted ${card.business_name}.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete card.",
        "error"
      );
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
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700 font-mono text-[10px] font-semibold uppercase tracking-wide">
                NFC &amp; QR Fleet
              </span>
              <span className="text-slate-500 text-xs flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Real-time Cloud Redirects
              </span>
            </div>
            <h1 className="font-heading text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight">
              Client Cards &amp; NFC Vault
            </h1>
            <p className="text-sm text-slate-500 max-w-2xl">
              Manage dynamic review redirects, monitor NFC tap &amp; QR scan
              totals, and export print-ready artwork for client cards.
            </p>
          </div>

          <Link
            href="/cards/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create New NFC/QR Card</span>
          </Link>
        </div>

        {/* 4 Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Total Saved Cards
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center">
                <Nfc className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="font-heading text-2xl font-bold text-slate-900">
                  {stats.totalCards}
                </span>
                <span className="text-xs text-slate-500">saved cards</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Total Lifetime Taps &amp; Scans
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-[#10B981] flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="font-heading text-2xl font-bold text-slate-900">
                  {stats.totalScans.toLocaleString()}
                </span>
                <span className="text-xs text-slate-500">total redirects</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Top Performing Business
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
                <Trophy className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              <p className="font-heading text-sm font-bold text-slate-900 truncate">
                {stats.topCard ? stats.topCard.business_name : "No cards yet"}
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-semibold text-slate-700">
                {stats.topCard ? `${stats.topCard.scan_count} scans` : "0 scans"}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Active vs. Paused Cards
              </span>
              <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                {stats.activeCards} Active
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 font-mono text-xs font-semibold">
                {stats.pausedCards} Paused
              </span>
            </div>
          </div>
        </div>

        {/* Saved Businesses & Cards Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {/* Toolbar */}
          <div className="p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg w-full sm:w-fit overflow-x-auto">
              {(
                [
                  { id: "all", label: `All (${stats.totalCards})` },
                  { id: "active", label: `Active (${stats.activeCards})` },
                  { id: "paused", label: `Paused (${stats.pausedCards})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`flex-1 sm:flex-none px-3 py-1.5 sm:py-1 rounded-md text-xs whitespace-nowrap transition-all ${
                    statusFilter === tab.id
                      ? "bg-white text-slate-900 font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900 font-medium"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by business, slug, or phone..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none transition-all"
              />
            </div>
          </div>

          {filteredCards.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
                <Nfc className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-heading text-base font-bold text-slate-900">
                  {cards.length === 0
                    ? "No TapReview cards created yet"
                    : "No matching cards found"}
                </h2>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {cards.length === 0
                    ? "Create your first NFC & Dynamic QR card to generate a custom link and print-ready PNG."
                    : "Try clearing your search query or switching the status filter."}
                </p>
              </div>
              {cards.length === 0 && (
                <Link
                  href="/cards/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Create First Card</span>
                </Link>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredCards.map((card) => {
                  const cleanDest = card.destination_url.replace(/^https?:\/\//, "");
                  const initials = card.business_name.slice(0, 2).toUpperCase();
                  return (
                    <div
                      key={card.id}
                      className={`p-4 space-y-3 ${!card.is_active ? "opacity-75" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden font-bold text-slate-700 text-xs">
                            {card.logo_url ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={card.logo_url}
                                alt={card.business_name}
                                className="w-full h-full object-contain p-0.5 bg-white"
                              />
                            ) : (
                              initials
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {card.business_name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {card.client_phone || "No phone saved"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 font-mono text-[11px] font-semibold">
                            {card.scan_count} scans
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={card.is_active}
                            aria-label={`Toggle ${card.business_name} active status`}
                            onClick={() => void handleToggleActive(card)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                              card.is_active ? "bg-[#10B981]" : "bg-slate-300"
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                card.is_active ? "translate-x-4.5" : "translate-x-1"
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-md">
                          <span className="font-mono text-[11px] font-semibold text-slate-800 truncate">
                            {displayHost}/{card.slug}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyLink(card)}
                            className="text-[#2563EB] font-semibold text-[11px] shrink-0"
                          >
                            {copiedId === card.id ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <a
                          href={card.destination_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-slate-500 hover:text-[#2563EB] inline-flex items-center gap-1 max-w-full truncate"
                        >
                          <span className="truncate">{cleanDest}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setPreviewCard(card)}
                          className="py-2 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                        >
                          QR Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCard(card)}
                          className="py-2 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={downloadingId === card.id}
                          onClick={() => void handleDownloadQr(card)}
                          className="py-2 px-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold"
                        >
                          {downloadingId === card.id ? "Saving..." : "PNG"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-mono text-[11px] uppercase tracking-wider select-none">
                    <th className="py-2.5 px-4 font-semibold">
                      Business &amp; Logo
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      Smart NFC / QR Link
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      Destination URL
                    </th>
                    <th className="py-2.5 px-4 text-center font-semibold">
                      QR Preview
                    </th>
                    <th className="py-2.5 px-4 text-center font-semibold">
                      Total Scans
                    </th>
                    <th className="py-2.5 px-4 text-center font-semibold">
                      Status
                    </th>
                    <th className="py-2.5 px-4 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredCards.map((card) => {
                    const cardUrl = `${origin}/${card.slug}`;
                    const cleanDest = card.destination_url.replace(
                      /^https?:\/\//,
                      ""
                    );
                    const initials = card.business_name
                      .slice(0, 2)
                      .toUpperCase();

                    return (
                      <tr
                        key={card.id}
                        className={`hover:bg-slate-50/70 transition-colors ${
                          !card.is_active ? "opacity-75" : ""
                        }`}
                      >
                        {/* Business & Logo */}
                        <td className="py-3 px-4 min-w-[220px]">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden font-bold text-slate-700 text-xs">
                              {card.logo_url ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={card.logo_url}
                                  alt={card.business_name}
                                  className="w-full h-full object-contain p-0.5 bg-white"
                                />
                              ) : (
                                initials
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-[13px] font-semibold text-slate-900 truncate max-w-[180px]">
                                  {card.business_name}
                                </p>
                                {!card.is_active && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 font-mono text-[9px] uppercase font-semibold">
                                    Paused
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                                {card.client_phone || "No phone saved"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Smart NFC / QR Link */}
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md max-w-[240px]">
                            <Nfc className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                            <span className="font-mono text-[11px] font-semibold text-slate-800 truncate">
                              {displayHost}/{card.slug}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyLink(card)}
                              title="Copy NFC Link"
                              className="ml-1 p-0.5 rounded text-slate-400 hover:text-slate-900 transition-colors shrink-0"
                            >
                              {copiedId === card.id ? (
                                <Check className="w-3.5 h-3.5 text-[#10B981]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Destination URL */}
                        <td className="py-3 px-4 max-w-[220px]">
                          <a
                            href={card.destination_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-[#2563EB] font-mono text-[11px] max-w-full group"
                          >
                            <span className="truncate group-hover:underline">
                              {cleanDest}
                            </span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        </td>

                        {/* Miniature QR Preview */}
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => setPreviewCard(card)}
                            title="Click to preview QR code"
                            className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2563EB] hover:shadow-xs transition-all cursor-pointer"
                          >
                            <QrCodePreview
                              url={cardUrl}
                              color={card.qr_color || "#0F172A"}
                              size={40}
                              showLogo={false}
                            />
                          </button>
                        </td>

                        {/* Total Scans */}
                        <td className="py-3 px-4 text-center">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 font-mono text-[11px] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                            {card.scan_count}
                          </span>
                        </td>

                        {/* Active / Paused Switch */}
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={card.is_active}
                            aria-label={`Toggle ${card.business_name} active status`}
                            onClick={() => void handleToggleActive(card)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                              card.is_active ? "bg-[#10B981]" : "bg-slate-300"
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                card.is_active
                                  ? "translate-x-4.5"
                                  : "translate-x-1"
                              }`}
                            />
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingCard(card)}
                              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingId === card.id}
                              onClick={() => void handleDownloadQr(card)}
                              title="Download Print-Ready QR PNG"
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              {downloadingId === card.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Download className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === card.id}
                              onClick={() => void handleDelete(card)}
                              title="Delete Card"
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              {deletingId === card.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>

        {/* Service-Category & Billing Overview */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                Service Categories &amp; Pending Billing Summary
              </h2>
              <p className="text-xs text-slate-500">
                Active work &amp; pending balances across Video Editing, Websites
                &amp; Menus, and QR/NFC Cards
                {latestMonth
                  ? ` • ${latestMonth.monthLabel}: ${formatInr(
                      latestMonth.totalBilled
                    )} billed (${formatInr(latestMonth.collectedAmount)} collected)`
                  : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/tracker"
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
              >
                Job Tracker
              </Link>
              <Link
                href="/tracker/sales"
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
              >
                Monthly Sales
              </Link>
              <Link
                href="/bills/new"
                className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
              >
                + New Invoice
              </Link>
            </div>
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
                <div
                  key={cat.key}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col justify-between gap-1.5"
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
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {previewCard && (
        <div
          role="dialog"
          aria-modal="true"
          data-lenis-prevent
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewCard(null);
          }}
        >
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-heading text-base font-bold text-slate-900 truncate">
                  {previewCard.business_name}
                </h2>
                <p className="font-mono text-[11px] text-slate-500 truncate">
                  {displayHost}/{previewCard.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCard(null)}
                aria-label="Close QR preview"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 flex flex-col items-center text-center gap-4">
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <QrCodePreview
                  url={`${origin}/${previewCard.slug}`}
                  color={previewCard.qr_color || "#0F172A"}
                  logoUrl={previewCard.logo_url}
                  size={220}
                />
              </div>

              <div className="space-y-1 w-full">
                <p className="font-heading text-sm font-bold text-slate-900 truncate">
                  {previewCard.qr_label || `Review ${previewCard.business_name}`}
                </p>
                <a
                  href={previewCard.destination_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 font-mono text-[11px] text-[#2563EB] hover:underline max-w-full"
                >
                  <span className="truncate">
                    {previewCard.destination_url.replace(/^https?:\/\//, "")}
                  </span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>

              <div className="w-full flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyLink(previewCard)}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
                <button
                  type="button"
                  disabled={downloadingId === previewCard.id}
                  onClick={() => void handleDownloadQr(previewCard)}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {downloadingId === previewCard.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Download PNG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingCard && (
        <EditCardModal
          card={editingCard}
          userId={userId}
          origin={origin}
          onClose={() => setEditingCard(null)}
          onSaved={(updated) => {
            setCards((prev) =>
              prev.map((c) => (c.id === updated.id ? updated : c))
            );
          }}
        />
      )}
    </AppShell>
  );
}
