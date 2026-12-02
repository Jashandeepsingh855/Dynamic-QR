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
  CheckCircle2,
} from "lucide-react";
import {
  DELIVERY_STATUS_LABELS,
  buildUpiPaymentUri,
  formatInr,
  formatInvoiceDate,
} from "@/lib/billing";
import { QrCodePreview } from "@/components/QrCodePreview";
import type { InvoiceTemplateProps } from "./types";

function ServiceIcon({ name }: { name: string }) {
  const cls = "w-4 h-4 print:w-6 print:h-6 text-slate-900";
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
    <div className="flex items-center gap-2 print:gap-3 min-w-0">
      {logoUrl && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={logoUrl}
          alt={displayName}
          className={`w-7 h-7 print:w-10 print:h-10 rounded-md object-contain shrink-0 ${
            dark ? "bg-white/95 p-0.5" : "bg-white border border-slate-200 p-0.5"
          }`}
        />
      )}
      <div className="min-w-0">
        <div
          className={`font-heading text-[15px] print:text-xl font-bold leading-none tracking-tight flex items-center gap-0.5 truncate ${
            dark ? "text-white" : "text-slate-900"
          }`}
        >
          <span className="truncate">{displayName}</span>
          <span style={{ color: accentColor }}>/</span>
        </div>
        <p
          className={`text-[8px] print:text-[10px] font-semibold uppercase tracking-[0.2em] mt-1 truncate ${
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
  upiQrAmount,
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

  const activePayAmount =
    upiQrAmount !== undefined ? upiQrAmount : invoice.balance_due;
  const upiUri = buildUpiPaymentUri({
    upiId: profile.upi_id,
    payeeName: profile.brand_name,
    amount: activePayAmount,
    invoiceNumber: invoice.invoice_number,
  });

  return (
    <div
      id="invoice-print-sheet"
      className="w-full min-w-[900px] bg-white shadow-lg rounded-xl overflow-hidden border border-slate-200 grid grid-cols-12 print:block print:shadow-none print:border-0 print:rounded-none print:min-w-0 print:w-full print:overflow-visible"
    >
      {/* PAGE 1 / PANEL 1: FRONT COVER */}
      <section className="invoice-print-page col-span-3 bg-[#171A20] text-white p-5 print:p-14 flex flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div
          className="absolute -right-12 bottom-24 print:-right-20 print:bottom-40 w-32 h-32 print:w-64 print:h-64 rounded-full opacity-90 pointer-events-none"
          style={{ backgroundColor: accent }}
        />

        <div className="relative z-10 flex items-start justify-between gap-2">
          <BrandLockup
            brandName={profile.brand_name}
            tagline={profile.tagline}
            logoUrl={profile.logo_url}
            accentColor={accent}
            dark
          />
          <ul className="text-right text-[9px] print:text-xs text-slate-300 space-y-0.5 print:space-y-1.5 font-medium shrink-0">
            {pillars.slice(0, 5).map((pillar, i) => (
              <li key={i}>{pillar}</li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 py-6 print:py-12 space-y-4 print:space-y-6">
          <div className="space-y-1">
            <h2 className="font-heading text-[28px] print:text-6xl font-bold leading-[1.06] tracking-tight text-white">
              Project
              <span className="block italic" style={{ color: accent }}>
                {docLabel}
              </span>
            </h2>
            <div
              className="w-9 print:w-16 h-[3px] print:h-1 rounded-full mt-2 print:mt-4"
              style={{ backgroundColor: accent }}
            />
          </div>
          <p className="text-xs print:text-base text-slate-300 leading-relaxed max-w-md">
            {invoice.project_title.trim()
              ? `Prepared for ${invoice.project_title.trim()}.`
              : "A detailed billing summary for your project."}
          </p>

          <div className="rounded-xl border border-white/15 bg-[#22262F] p-3 print:p-5 flex items-center gap-2.5 print:gap-4 max-w-sm">
            <div
              className="w-8 h-8 print:w-12 print:h-12 rounded-lg flex items-center justify-center text-slate-950 shrink-0"
              style={{ backgroundColor: accent }}
            >
              <Clapperboard className="w-4 h-4 print:w-6 print:h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] print:text-sm font-bold uppercase tracking-wider text-white truncate">
                {invoice.invoice_number || "INV-DRAFT"}
              </p>
              <p className="text-[10px] print:text-xs text-slate-400 truncate">
                {formatInvoiceDate(invoice.issue_date)}
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 pt-4 print:pt-6 border-t border-white/10 flex items-center justify-between gap-2">
          <p className="text-[8px] print:text-xs uppercase tracking-[0.2em] text-slate-400 leading-relaxed">
            Creative Solutions
            <br />
            For Brands &amp; Businesses
          </p>
          <span
            className="w-7 print:w-12 h-[2px] print:h-1 rounded-full shrink-0"
            style={{ backgroundColor: accent }}
          />
        </div>
      </section>

      {/* PAGE 2 / PANEL 2: MAIN INVOICE SHEET */}
      <section className="invoice-print-page col-span-6 bg-[#F7F7F5] text-slate-900 p-6 print:p-12 flex flex-col justify-between border-x border-slate-200/80 print:border-x-0">
        <div className="space-y-4 print:space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between gap-4 pb-3.5 print:pb-5 border-b border-slate-200">
            <BrandLockup
              brandName={profile.brand_name}
              tagline={profile.tagline}
              logoUrl={profile.logo_url}
              accentColor={accent}
            />
            <div className="text-right shrink-0">
              <p className="font-heading text-base print:text-2xl font-bold tracking-[0.18em] text-slate-900 uppercase leading-none">
                {invoice.doc_type}
              </p>
              <span
                className="inline-block mt-1.5 px-2.5 py-0.5 print:px-3.5 print:py-1 rounded font-mono text-[10px] print:text-xs font-bold text-slate-950"
                style={{ backgroundColor: accent }}
              >
                # {invoice.invoice_number || "DRAFT"}
              </span>
            </div>
          </div>

          {/* Client & Dates */}
          <div className="grid grid-cols-12 gap-4 print:gap-6 items-start">
            <div className="col-span-6 space-y-1 print:space-y-1.5">
              <span
                className="inline-block px-2 py-0.5 print:px-3 print:py-1 rounded-full text-[10px] print:text-xs font-bold text-slate-950"
                style={{ backgroundColor: accent }}
              >
                Billed To
              </span>
              <p className="font-heading text-sm print:text-lg font-bold text-slate-900 pt-0.5">
                {invoice.client_name.trim() || "Client Name"}
              </p>
              <div className="text-[11px] print:text-xs text-slate-600 space-y-0.5 leading-snug">
                {invoice.client_email && <p>{invoice.client_email}</p>}
                {invoice.client_phone && <p>{invoice.client_phone}</p>}
                {invoice.client_address && <p>{invoice.client_address}</p>}
                {invoice.client_gstin && (
                  <p className="font-mono text-[10px] print:text-xs">
                    GSTIN: {invoice.client_gstin}
                  </p>
                )}
              </div>
            </div>

            <div className="col-span-6 border-l border-slate-300 pl-4 print:pl-6 space-y-1 print:space-y-1.5 text-[11px] print:text-xs">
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
              {(invoice.start_date || invoice.delivery_date) && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Schedule</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {formatInvoiceDate(invoice.start_date)} →{" "}
                    {formatInvoiceDate(invoice.delivery_date)}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Work Status</span>
                <span className="font-semibold text-slate-900 text-right">
                  {DELIVERY_STATUS_LABELS[invoice.delivery_status]}
                </span>
              </div>
              {invoice.project_title && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Project</span>
                  <span className="font-semibold text-slate-900 text-right truncate max-w-[140px] print:max-w-[220px]">
                    {invoice.project_title}
                  </span>
                </div>
              )}
              {invoice.linked_card_slug && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Card Slug</span>
                  <span className="font-mono text-[10px] print:text-xs font-semibold text-slate-800">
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
                <tr className="bg-[#23272F] text-white text-[10px] print:text-xs font-semibold">
                  <th className="py-2 px-2.5 print:py-3 print:px-3.5 rounded-l-md w-8 print:w-10">
                    #
                  </th>
                  <th className="py-2 px-2.5 print:py-3 print:px-3.5">
                    Description
                  </th>
                  <th className="py-2 px-2 print:py-3 print:px-3 text-center w-10 print:w-14">
                    Qty
                  </th>
                  <th className="py-2 px-2.5 print:py-3 print:px-3.5 text-right w-20 print:w-28">
                    Rate (INR)
                  </th>
                  <th className="py-2 px-2.5 print:py-3 print:px-3.5 text-right rounded-r-md w-24 print:w-32">
                    Amount (INR)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[11px] print:text-sm">
                {items.map((item, idx) => (
                  <tr key={idx} className="align-top">
                    <td className="py-2 px-2.5 print:py-3 print:px-3.5 font-mono text-slate-500">
                      {String(idx + 1).padStart(2, "0")}
                    </td>
                    <td className="py-2 px-2.5 print:py-3 print:px-3.5 font-medium text-slate-900">
                      {item.description.trim() || "Service description"}
                    </td>
                    <td className="py-2 px-2 print:py-3 print:px-3 text-center font-mono text-slate-700">
                      {item.quantity}
                    </td>
                    <td className="py-2 px-2.5 print:py-3 print:px-3.5 text-right font-mono text-slate-700">
                      {formatInr(item.unit_rate, false)}
                    </td>
                    <td className="py-2 px-2.5 print:py-3 print:px-3.5 text-right font-mono font-semibold text-slate-900">
                      {formatInr(item.line_total, false)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals + Advance & Balance Due */}
          <div className="flex flex-col items-end space-y-1 print:space-y-1.5 pt-1 text-xs print:text-sm">
            <div className="w-60 print:w-72 flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatInr(invoice.subtotal)}
              </span>
            </div>
            {invoice.discount_amount > 0 && (
              <div className="w-60 print:w-72 flex items-center justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-mono font-semibold text-emerald-700">
                  −{formatInr(invoice.discount_amount)}
                </span>
              </div>
            )}
            {invoice.gst_enabled && (
              <div className="w-60 print:w-72 flex items-center justify-between text-slate-600">
                <span>GST ({invoice.gst_rate}%)</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatInr(invoice.tax_amount)}
                </span>
              </div>
            )}
            <div className="mt-1 flex items-center rounded-md overflow-hidden shadow-xs">
              <span className="px-3.5 py-1.5 print:px-5 print:py-2 bg-[#1F242D] text-white font-heading text-xs print:text-sm font-bold">
                Total Amount
              </span>
              <span
                className="px-3.5 py-1.5 print:px-5 print:py-2 font-mono text-sm print:text-lg font-bold text-slate-950"
                style={{ backgroundColor: accent }}
              >
                {formatInr(invoice.total_amount)}
              </span>
            </div>

            {(invoice.advance_amount > 0 || invoice.balance_due < invoice.total_amount) && (
              <div className="w-60 print:w-72 pt-1.5 space-y-1 text-[11px] print:text-xs">
                <div className="flex items-center justify-between text-emerald-700 font-medium">
                  <span>Advance / Paid</span>
                  <span className="font-mono font-semibold">
                    −{formatInr(invoice.advance_amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-900 font-bold border-t border-slate-300 pt-1">
                  <span>Balance Due</span>
                  <span className="font-mono">
                    {formatInr(invoice.balance_due)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Payment Details (with Dynamic UPI QR) + Terms + Footer Contacts */}
        <div className="space-y-3 print:space-y-4 pt-4 mt-4 border-t border-slate-200">
          <div className="grid grid-cols-12 gap-4 print:gap-6 text-[10px] print:text-xs">
            <div className="col-span-6 space-y-2">
              <div className="flex items-center gap-1.5 font-heading text-xs print:text-sm font-bold text-slate-900">
                <Wallet className="w-3.5 h-3.5 print:w-4 print:h-4 text-slate-700" />
                <span>Payment Details</span>
              </div>

              <div className="flex items-start gap-3">
                {invoice.balance_due <= 0 && invoice.total_amount > 0 ? (
                  <div className="px-2.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-1.5 shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <div>
                      <p className="font-heading text-[10px] font-bold">
                        PAID IN FULL
                      </p>
                      <p className="font-mono text-[9px]">₹0 Balance</p>
                    </div>
                  </div>
                ) : upiUri ? (
                  <div className="p-1.5 bg-white rounded-lg border border-slate-200 shadow-xs flex flex-col items-center shrink-0">
                    <QrCodePreview
                      url={upiUri}
                      color="#0F172A"
                      dotStyle="square"
                      cornerStyle="square"
                      size={66}
                      showLogo={false}
                    />
                    <span className="mt-1 font-mono text-[8px] font-bold text-slate-700">
                      Pay {formatInr(activePayAmount)}
                    </span>
                  </div>
                ) : null}

                <div className="space-y-0.5 print:space-y-1 text-slate-600 min-w-0">
                  {profile.upi_id && (
                    <p className="truncate">
                      <span className="text-slate-400">UPI:</span>{" "}
                      <span className="font-mono font-semibold text-slate-800">
                        {profile.upi_id}
                      </span>
                    </p>
                  )}
                  {profile.bank_name && (
                    <p className="truncate">
                      <span className="text-slate-400">Bank:</span>{" "}
                      <span className="font-medium text-slate-800">
                        {profile.bank_name}
                      </span>
                    </p>
                  )}
                  {profile.account_number && (
                    <p className="truncate">
                      <span className="text-slate-400">A/C:</span>{" "}
                      <span className="font-mono text-slate-800">
                        {profile.account_number}
                      </span>
                    </p>
                  )}
                  {profile.ifsc && (
                    <p className="truncate">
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
                        Add UPI ID in Brand &amp; Payment for live UPI QR.
                      </p>
                    )}
                </div>
              </div>
            </div>

            <div className="col-span-6 border-l border-slate-200 pl-4 print:pl-6 space-y-1.5">
              <div className="flex items-center gap-1.5 font-heading text-xs print:text-sm font-bold text-slate-900">
                <FileText className="w-3.5 h-3.5 print:w-4 print:h-4 text-slate-700" />
                <span>Terms &amp; Conditions</span>
              </div>
              <ul className="space-y-1 text-slate-600">
                {terms.map((term, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1 print:mt-1.5 shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span>{term}</span>
                  </li>
                ))}
                {invoice.notes && (
                  <li className="flex items-start gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1 print:mt-1.5 shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <span>{invoice.notes}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="pt-2.5 print:pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px] print:text-xs text-slate-600">
            {profile.contact_email && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3 h-3 print:w-3.5 print:h-3.5 text-slate-800" />
                {profile.contact_email}
              </span>
            )}
            {profile.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3 h-3 print:w-3.5 print:h-3.5 text-slate-800" />
                {profile.phone}
              </span>
            )}
            {profile.website && (
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-3 h-3 print:w-3.5 print:h-3.5 text-slate-800" />
                {profile.website}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* PAGE 3 / PANEL 3: THANK YOU & SERVICES BACK PAGE */}
      <section className="invoice-print-page invoice-print-page-last col-span-3 bg-[#171A20] text-white p-5 print:p-14 flex flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div
          className="absolute -bottom-8 -left-6 right-0 h-12 print:h-20 -rotate-3 opacity-90 pointer-events-none"
          style={{ backgroundColor: accent }}
        />

        <div className="relative z-10">
          <BrandLockup
            brandName={profile.brand_name}
            tagline={profile.tagline}
            logoUrl={profile.logo_url}
            accentColor={accent}
            dark
          />
        </div>

        <div className="relative z-10 py-5 print:py-10 space-y-4 print:space-y-7">
          <div className="space-y-1.5">
            <h2 className="font-heading text-[28px] print:text-6xl font-bold italic leading-[1.02] tracking-tight text-white">
              Thank
              <span className="block" style={{ color: accent }}>
                You!
              </span>
            </h2>
            <div
              className="w-9 print:w-16 h-[3px] print:h-1 rounded-full mt-2 print:mt-4"
              style={{ backgroundColor: accent }}
            />
          </div>

          <p className="text-[11px] print:text-base text-slate-300 leading-relaxed max-w-md">
            It was a pleasure working with you. We truly appreciate your trust
            and support.
          </p>

          <div className="space-y-2 print:space-y-4 pt-1">
            <p className="font-heading text-xs print:text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
              <span style={{ color: accent }}>/</span>
              <span>Our Services</span>
            </p>
            <div className="grid grid-cols-2 gap-2 print:gap-4">
              {tiles.map((tile, idx) => (
                <div
                  key={idx}
                  className="rounded-lg print:rounded-xl bg-[#E7E9E6] text-slate-900 p-2 print:p-5 flex flex-col items-center text-center gap-1 print:gap-2.5 shadow-xs"
                >
                  <ServiceIcon name={tile.icon} />
                  <span className="text-[9px] print:text-xs font-semibold leading-tight">
                    {tile.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 h-4 print:h-8" />
      </section>
    </div>
  );
}
