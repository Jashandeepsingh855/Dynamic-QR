"use client";

import {
  Video,
  Code2,
  Utensils,
  QrCode,
  Layers,
  Megaphone,
  Sparkles,
  Mail,
  Phone,
  Globe,
  Wallet,
  FileText,
  Clapperboard,
} from "lucide-react";
import { formatInr, formatInvoiceDate } from "@/lib/billing";
import type { InvoiceTemplateProps } from "./types";

function ServiceIcon({ name }: { name: string }) {
  const cls = "w-4 h-4 text-slate-900";
  switch (name) {
    case "video":
      return <Video className={cls} />;
    case "code":
      return <Code2 className={cls} />;
    case "utensils":
      return <Utensils className={cls} />;
    case "qr":
      return <QrCode className={cls} />;
    case "layers":
      return <Layers className={cls} />;
    case "megaphone":
      return <Megaphone className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

function BrandLockup({
  brandName,
  tagline,
  logoUrl,
  accentColor,
  dark = false,
}: {
  brandName: string;
  tagline: string;
  logoUrl: string | null;
  accentColor: string;
  dark?: boolean;
}) {
  const displayName = brandName.trim() || "Your Brand";
  const displayTagline = tagline.trim() || "CREATIVE STUDIO";

  return (
    <div className="flex items-center gap-2 min-w-0">
      {logoUrl && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={logoUrl}
          alt={displayName}
          className={`w-7 h-7 rounded-md object-contain shrink-0 ${
            dark ? "bg-white/95 p-0.5" : "bg-white border border-slate-200 p-0.5"
          }`}
        />
      )}
      <div className="min-w-0">
        <div
          className={`font-heading text-base font-bold leading-none tracking-tight flex items-center gap-0.5 truncate ${
            dark ? "text-white" : "text-slate-900"
          }`}
        >
          <span className="truncate">{displayName}</span>
          <span style={{ color: accentColor }}>/</span>
        </div>
        <p
          className={`text-[8px] font-semibold uppercase tracking-[0.22em] mt-1 truncate ${
            dark ? "text-slate-400" : "text-slate-500"
          }`}
        >
          {displayTagline}
        </p>
      </div>
    </div>
  );
}

export function TrifoldAgencyTemplate({
  invoice,
  items,
  profile,
}: InvoiceTemplateProps) {
  const accent = profile.accent_color || "#D4F408";
  const docLabel =
    invoice.doc_type === "ESTIMATE"
      ? "Estimate"
      : invoice.doc_type === "RECEIPT"
      ? "Receipt"
      : "Invoice";

  const pillars =
    profile.cover_pillars.length > 0
      ? profile.cover_pillars
      : ["Strategy", "Design", "Video", "Web"];
  const tiles = profile.service_tiles.slice(0, 6);
  const terms = profile.default_terms.filter((t) => t.trim().length > 0);

  return (
    <div
      id="invoice-print-sheet"
      className="w-full min-w-[960px] max-w-[1180px] mx-auto bg-white shadow-xl rounded-xl overflow-hidden border border-slate-200 grid grid-cols-12 print:shadow-none print:border-0 print:rounded-none print:max-w-none print:min-w-0 print:w-full"
    >
      {/* PANEL 1: LEFT COVER (3 cols) */}
      <section className="col-span-3 bg-[#171A20] text-white p-6 flex flex-col justify-between relative overflow-hidden min-h-[680px]">
        {/* Subtle technical grid */}
        <div
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        {/* Decorative accent circle */}
        <div
          className="absolute -right-10 bottom-28 w-36 h-36 rounded-full opacity-90 pointer-events-none"
          style={{ backgroundColor: accent }}
        />

        {/* Top header */}
        <div className="relative z-10 flex items-start justify-between gap-2">
          <BrandLockup
            brandName={profile.brand_name}
            tagline={profile.tagline}
            logoUrl={profile.logo_url}
            accentColor={accent}
            dark
          />
          <ul className="text-right text-[9px] text-slate-300 space-y-0.5 font-medium shrink-0">
            {pillars.slice(0, 5).map((pillar, i) => (
              <li key={i}>{pillar}</li>
            ))}
          </ul>
        </div>

        {/* Hero Title */}
        <div className="relative z-10 my-auto py-8 space-y-4">
          <div className="space-y-1">
            <h2 className="font-heading text-3xl font-bold leading-[1.05] tracking-tight text-white">
              Project
              <span className="block italic" style={{ color: accent }}>
                {docLabel}
              </span>
            </h2>
            <div
              className="w-9 h-[3px] rounded-full mt-2"
              style={{ backgroundColor: accent }}
            />
          </div>
          <p className="text-xs text-slate-300 leading-relaxed max-w-[190px]">
            {invoice.project_title.trim()
              ? `Prepared for ${invoice.project_title.trim()}.`
              : "A detailed billing summary for your project."}
          </p>

          {/* Studio card accent visual */}
          <div className="mt-6 rounded-xl border border-white/15 bg-white/5 backdrop-blur-xs p-3.5 flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-950 shrink-0"
              style={{ backgroundColor: accent }}
            >
              <Clapperboard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white truncate">
                {invoice.invoice_number || "INV-DRAFT"}
              </p>
              <p className="text-[10px] text-slate-400 truncate">
                {formatInvoiceDate(invoice.issue_date)}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom tagline */}
        <div className="relative z-10 pt-4 border-t border-white/10 flex items-center justify-between gap-2">
          <p className="text-[8px] uppercase tracking-[0.2em] text-slate-400 leading-relaxed">
            Creative Solutions
            <br />
            For Brands &amp; Businesses
          </p>
          <span
            className="w-7 h-[2px] rounded-full shrink-0"
            style={{ backgroundColor: accent }}
          />
        </div>
      </section>

      {/* PANEL 2: CENTER INVOICE SHEET (6 cols) */}
      <section className="col-span-6 bg-[#F7F7F5] text-slate-900 p-7 flex flex-col justify-between border-x border-slate-200/80">
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <BrandLockup
              brandName={profile.brand_name}
              tagline={profile.tagline}
              logoUrl={profile.logo_url}
              accentColor={accent}
            />
            <div className="text-right shrink-0">
              <p className="font-heading text-lg font-bold tracking-[0.18em] text-slate-900 uppercase">
                {invoice.doc_type}
              </p>
              <span
                className="inline-block mt-1 px-2.5 py-0.5 rounded font-mono text-[11px] font-bold text-slate-950"
                style={{ backgroundColor: accent }}
              >
                # {invoice.invoice_number || "DRAFT"}
              </span>
            </div>
          </div>

          {/* Client & Invoice Dates */}
          <div className="grid grid-cols-12 gap-4 items-start">
            <div className="col-span-6 space-y-1.5">
              <span
                className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-slate-950"
                style={{ backgroundColor: accent }}
              >
                Billed To
              </span>
              <p className="font-heading text-sm font-bold text-slate-900">
                {invoice.client_name.trim() || "Client Name"}
              </p>
              <div className="text-[11px] text-slate-600 space-y-0.5 leading-snug">
                {invoice.client_email && <p>{invoice.client_email}</p>}
                {invoice.client_phone && <p>{invoice.client_phone}</p>}
                {invoice.client_address && <p>{invoice.client_address}</p>}
                {invoice.client_gstin && (
                  <p className="font-mono text-[10px]">
                    GSTIN: {invoice.client_gstin}
                  </p>
                )}
              </div>
            </div>

            <div className="col-span-6 border-l border-slate-300 pl-4 space-y-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Issue Date</span>
                <span className="font-semibold text-slate-900">
                  {formatInvoiceDate(invoice.issue_date)}
                </span>
              </div>
              {invoice.due_date && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Due Date</span>
                  <span className="font-semibold text-slate-900">
                    {formatInvoiceDate(invoice.due_date)}
                  </span>
                </div>
              )}
              {invoice.project_title && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Project</span>
                  <span className="font-semibold text-slate-900 text-right truncate max-w-[140px]">
                    {invoice.project_title}
                  </span>
                </div>
              )}
              {invoice.linked_card_slug && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Card Slug</span>
                  <span className="font-mono text-[10px] font-semibold text-slate-800">
                    /{invoice.linked_card_slug}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#23272F] text-white text-[10px] font-semibold">
                  <th className="py-2 px-2.5 rounded-l-md w-9">#</th>
                  <th className="py-2 px-2.5">Description</th>
                  <th className="py-2 px-2 text-center w-12">Qty</th>
                  <th className="py-2 px-2.5 text-right w-20">Rate (INR)</th>
                  <th className="py-2 px-2.5 text-right rounded-r-md w-24">
                    Amount (INR)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[11px]">
                {items.map((item, idx) => (
                  <tr key={idx} className="align-top">
                    <td className="py-2.5 px-2.5 font-mono text-slate-500">
                      {String(idx + 1).padStart(2, "0")}
                    </td>
                    <td className="py-2.5 px-2.5 font-medium text-slate-900">
                      {item.description.trim() || "Service description"}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-slate-700">
                      {formatInr(item.unit_rate, false)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-semibold text-slate-900">
                      {formatInr(item.line_total, false)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Block */}
          <div className="flex flex-col items-end space-y-1.5 pt-1 text-xs">
            <div className="w-60 flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatInr(invoice.subtotal)}
              </span>
            </div>
            {invoice.discount_amount > 0 && (
              <div className="w-60 flex items-center justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-mono font-semibold text-emerald-700">
                  −{formatInr(invoice.discount_amount)}
                </span>
              </div>
            )}
            {invoice.gst_enabled && (
              <div className="w-60 flex items-center justify-between text-slate-600">
                <span>GST ({invoice.gst_rate}%)</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatInr(invoice.tax_amount)}
                </span>
              </div>
            )}
            <div className="mt-1 flex items-center rounded-md overflow-hidden shadow-xs">
              <span className="px-4 py-1.5 bg-[#1F242D] text-white font-heading text-xs font-bold">
                Total Amount
              </span>
              <span
                className="px-4 py-1.5 font-mono text-sm font-bold text-slate-950"
                style={{ backgroundColor: accent }}
              >
                {formatInr(invoice.total_amount)}
              </span>
            </div>
          </div>
        </div>

        {/* Payment Details + Terms + Footer Contacts */}
        <div className="space-y-4 pt-5 mt-4 border-t border-slate-200">
          <div className="grid grid-cols-12 gap-4 text-[10px]">
            <div className="col-span-6 space-y-1.5">
              <div className="flex items-center gap-1.5 font-heading text-xs font-bold text-slate-900">
                <Wallet className="w-3.5 h-3.5 text-slate-700" />
                <span>Payment Details</span>
              </div>
              <div className="space-y-0.5 text-slate-600">
                {profile.upi_id && (
                  <p>
                    <span className="text-slate-400">UPI ID:</span>{" "}
                    <span className="font-mono font-semibold text-slate-800">
                      {profile.upi_id}
                    </span>
                  </p>
                )}
                {profile.bank_name && (
                  <p>
                    <span className="text-slate-400">Bank:</span>{" "}
                    <span className="font-medium text-slate-800">
                      {profile.bank_name}
                    </span>
                  </p>
                )}
                {profile.account_number && (
                  <p>
                    <span className="text-slate-400">A/C No.:</span>{" "}
                    <span className="font-mono text-slate-800">
                      {profile.account_number}
                    </span>
                  </p>
                )}
                {profile.ifsc && (
                  <p>
                    <span className="text-slate-400">IFSC:</span>{" "}
                    <span className="font-mono text-slate-800">
                      {profile.ifsc}
                    </span>
                  </p>
                )}
                {!profile.upi_id &&
                  !profile.bank_name &&
                  !profile.account_number && (
                    <p className="text-slate-400 italic">
                      Add UPI or bank details in Brand Profile.
                    </p>
                  )}
              </div>
            </div>

            <div className="col-span-6 border-l border-slate-200 pl-4 space-y-1.5">
              <div className="flex items-center gap-1.5 font-heading text-xs font-bold text-slate-900">
                <FileText className="w-3.5 h-3.5 text-slate-700" />
                <span>Terms &amp; Conditions</span>
              </div>
              <ul className="space-y-1 text-slate-600">
                {terms.map((term, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span>{term}</span>
                  </li>
                ))}
                {invoice.notes && (
                  <li className="flex items-start gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span>{invoice.notes}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Bottom Contact Strip */}
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600">
            {profile.contact_email && (
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3 h-3 text-slate-800" />
                {profile.contact_email}
              </span>
            )}
            {profile.phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3 h-3 text-slate-800" />
                {profile.phone}
              </span>
            )}
            {profile.website && (
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3 h-3 text-slate-800" />
                {profile.website}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* PANEL 3: RIGHT THANK YOU & SERVICES (3 cols) */}
      <section className="col-span-3 bg-[#171A20] text-white p-6 flex flex-col justify-between relative overflow-hidden min-h-[680px]">
        <div
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div
          className="absolute -bottom-8 -left-6 right-0 h-14 -rotate-3 opacity-90 pointer-events-none"
          style={{ backgroundColor: accent }}
        />

        {/* Brand */}
        <div className="relative z-10">
          <BrandLockup
            brandName={profile.brand_name}
            tagline={profile.tagline}
            logoUrl={profile.logo_url}
            accentColor={accent}
            dark
          />
        </div>

        {/* Thank You + Services */}
        <div className="relative z-10 my-auto py-6 space-y-5">
          <div className="space-y-1.5">
            <h2 className="font-heading text-3xl font-bold italic leading-[1.02] tracking-tight text-white">
              Thank
              <span className="block" style={{ color: accent }}>
                You!
              </span>
            </h2>
            <div
              className="w-9 h-[3px] rounded-full mt-2"
              style={{ backgroundColor: accent }}
            />
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed">
            It was a pleasure working with you. We truly appreciate your trust
            and support.
          </p>

          <div className="space-y-2.5 pt-2">
            <p className="font-heading text-xs font-bold tracking-tight text-white flex items-center gap-1">
              <span style={{ color: accent }}>/</span>
              <span>Our Services</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {tiles.map((tile, idx) => (
                <div
                  key={idx}
                  className="rounded-lg bg-[#E7E9E6] text-slate-900 p-2.5 flex flex-col items-center text-center gap-1.5 shadow-xs"
                >
                  <ServiceIcon name={tile.icon} />
                  <span className="text-[9px] font-semibold leading-tight">
                    {tile.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 h-6" />
      </section>
    </div>
  );
}
