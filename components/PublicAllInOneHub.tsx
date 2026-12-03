"use client";

import { useRef, useState } from "react";
import {
  ArrowUpRight,
  AtSign,
  Check,
  Copy,
  Download,
  Globe,
  IndianRupee,
  Layers,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Star,
} from "lucide-react";
import {
  buildVCardString,
  type ResolvedAllInOneHub,
} from "@/lib/qr-modes";
import { useEditorialReveal } from "@/lib/useEditorialReveal";

interface PublicAllInOneHubProps {
  hub: ResolvedAllInOneHub;
  slug: string;
  embedded?: boolean;
}

export function PublicAllInOneHub({
  hub,
  slug,
  embedded = false,
}: PublicAllInOneHubProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  useEditorialReveal(
    containerRef,
    `${slug}-${hub.enabledServices.join(",")}-${embedded ? "emb" : "page"}`
  );

  const initials =
    hub.businessName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "TR";

  function handleDownloadVcf() {
    if (!hub.contact) return;
    const vcard = buildVCardString({
      fullName: hub.contact.fullName,
      role: hub.contact.role,
      phone: hub.contact.phone,
      whatsapp: hub.contact.whatsappPhone,
      email: hub.contact.email,
      websiteOrSocial: hub.contact.instagramUrl || hub.contact.websiteUrl,
      cityAddress: hub.contact.cityAddress,
    });
    if (!vcard) return;

    const blob = new Blob([vcard], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug || "contact"}.vcf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleCopyUpi() {
    if (!hub.upi?.upiId) return;
    try {
      await navigator.clipboard.writeText(hub.upi.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Ignore if clipboard API unavailable
    }
  }

  const content = (
    <div
      ref={containerRef}
      className={`w-full bg-[#F4F5F4] rounded-[32px] border border-white/80 shadow-[0_28px_80px_-28px_rgba(21,22,23,0.2)] ${
        embedded ? "p-3 space-y-3" : "max-w-3xl p-4 sm:p-6 space-y-5"
      }`}
    >
      {/* Top Floating Pill Chrome Bar */}
      <header
        data-reveal-hero
        className="flex flex-wrap items-center justify-between gap-2 bg-white/80 backdrop-blur-sm rounded-full px-3 py-2 border border-white shadow-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-full bg-[#212224] text-white font-heading text-xs font-extrabold inline-flex items-center justify-center shrink-0">
            TR<span className="text-[#F5E0C0]">+</span>
          </span>
          <span className="text-xs font-bold text-[#151617] truncate">
            {hub.businessName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-[#F5E0C0] text-[#151617] text-[11px] font-bold">
            {hub.enabledServices.length} Active
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#212224] text-white text-[11px] font-semibold inline-flex items-center gap-1">
            <Layers className="w-3 h-3 text-[#F5E0C0]" aria-hidden="true" />
            <span>Hub</span>
          </span>
        </div>
      </header>

      {/* Main Bento Dashboard Grid */}
      <div
        className={
          embedded
            ? "space-y-3"
            : "grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
        }
      >
        {/* Left Column: Matte Charcoal Spotlight Card + Pastel Highlight Tiles */}
        <div
          className={
            embedded ? "space-y-3" : "lg:col-span-6 space-y-3.5 min-w-0"
          }
        >
          {/* Matte Charcoal Spotlight Identity Card */}
          <section
            data-reveal-hero
            className="rounded-[28px] bg-gradient-to-br from-[#2B2C2F] via-[#212224] to-[#17181A] text-white p-5 sm:p-6 space-y-4 shadow-[0_24px_48px_-20px_rgba(21,22,23,0.45)] relative overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-14 h-14 rounded-2xl bg-white text-[#151617] flex items-center justify-center overflow-hidden font-heading text-base font-extrabold shrink-0 shadow-sm">
                {hub.logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={hub.logoUrl}
                    alt={hub.businessName}
                    className="w-full h-full object-contain p-1.5"
                  />
                ) : (
                  initials
                )}
              </div>

              <div className="text-right space-y-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5E0C0] text-[#151617] text-[10px] font-bold">
                  Verified Hub
                </span>
                <p className="font-mono text-[11px] text-white/60 truncate max-w-[140px]">
                  /{slug || "hub"}
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <h1 className="font-heading text-2xl sm:text-[26px] font-bold tracking-tight leading-tight">
                {hub.businessName}
              </h1>
              {hub.tagline && (
                <p className="text-xs sm:text-sm text-[#D9C096] font-medium">
                  {hub.tagline}
                </p>
              )}
              {hub.contact?.cityAddress && (
                <p className="text-xs text-white/70 inline-flex items-center gap-1.5 pt-0.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{hub.contact.cityAddress}</span>
                </p>
              )}
            </div>

            {/* Warm Champagne Signal Rings + Primary Action */}
            <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
              <div className="space-y-1">
                <span className="text-[10px] text-white/60 block">
                  Live Smart Standee
                </span>
                <div className="flex items-center" aria-hidden="true">
                  <span className="w-7 h-7 rounded-full bg-[#D9C096]" />
                  <span className="w-6 h-6 -ml-2 rounded-full bg-[#AE9978]" />
                  <span className="w-5 h-5 -ml-1.5 rounded-full bg-[#7E705A]" />
                  <span className="w-4 h-4 -ml-1 rounded-full bg-[#544B3E]" />
                </div>
              </div>

              {hub.googleReviewUrl ? (
                <a
                  href={hub.googleReviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tr-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F5E0C0] hover:bg-[#ECD0A6] text-[#151617] text-xs font-bold shadow-sm"
                >
                  <Star
                    className="w-3.5 h-3.5 fill-amber-500 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>Review on Google</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              ) : hub.contact ? (
                <button
                  type="button"
                  onClick={handleDownloadVcf}
                  className="tr-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F5E0C0] hover:bg-[#ECD0A6] text-[#151617] text-xs font-bold shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Save Contact (.vcf)</span>
                </button>
              ) : null}
            </div>
          </section>

          {/* Twin Pastel Highlight Bento Tiles (Sand + Powder Blue) */}
          {(hub.whatsapp || hub.instagram) && (
            <div
              data-reveal-hero
              className="grid grid-cols-2 gap-2.5"
            >
              {hub.whatsapp && (
                <a
                  href={hub.whatsapp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`tr-card-lift rounded-[24px] bg-[#F5E0C0] p-4 flex flex-col justify-between gap-3 ${
                    !hub.instagram ? "col-span-2" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-full bg-[#212224] text-[#F5E0C0] flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 text-[#151617]/70"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-heading text-sm font-bold text-[#151617]">
                      WhatsApp Chat
                    </p>
                    <p className="font-mono text-[11px] text-[#151617]/75 truncate">
                      {hub.whatsapp.phone}
                    </p>
                  </div>
                </a>
              )}

              {hub.instagram && (
                <a
                  href={hub.instagram.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`tr-card-lift rounded-[24px] bg-[#D6E2FA] p-4 flex flex-col justify-between gap-3 ${
                    !hub.whatsapp ? "col-span-2" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-full bg-white text-[#151617] flex items-center justify-center shrink-0">
                      <AtSign className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 text-[#151617]/70"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-heading text-sm font-bold text-[#151617]">
                      Instagram
                    </p>
                    <p className="font-mono text-[11px] text-[#151617]/75 truncate">
                      @{hub.instagram.username}
                    </p>
                  </div>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Elevated Stone Sheet with Action Bento Cards */}
        <aside
          data-reveal-hero
          className={`${
            embedded ? "" : "lg:col-span-6"
          } bg-[#EAECEB] rounded-[28px] p-4 sm:p-5 space-y-3.5 min-w-0`}
        >
          <div className="w-10 h-1 rounded-full bg-[#B9BCBA] mx-auto" />

          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base sm:text-lg font-bold text-[#151617] tracking-tight">
                Quick Client Actions
              </h2>
              <p className="text-[11px] text-[#6A6D6B]">
                Direct links, contact card &amp; instant UPI
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white text-[#151617] font-mono text-[10px] font-bold shadow-xs whitespace-nowrap shrink-0">
              1-Tap
            </span>
          </div>

          <div className="space-y-2.5">
            {/* Google Review Action Card (when also shown inside sheet for easy tap) */}
            {hub.googleReviewUrl && (
              <a
                href={hub.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tr-card-lift bg-white rounded-[22px] border border-white/80 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-2xl bg-[#F5E0C0] text-[#151617] flex items-center justify-center shrink-0">
                    <Star
                      className="w-4 h-4 fill-amber-500 text-amber-600"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#151617]">
                      Rate Us on Google Reviews
                    </p>
                    <p className="text-[11px] text-[#6A6D6B] truncate">
                      Share a quick 5-star review
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-[#212224] text-white text-[11px] font-semibold shrink-0">
                  Review
                </span>
              </a>
            )}

            {/* Contact Card Bento Box */}
            {hub.contact && (
              <div className="tr-card-lift bg-white rounded-[22px] border border-white/80 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#151617]">
                    Save Contact &amp; Call
                  </span>
                  <span className="font-mono text-[11px] text-[#6A6D6B]">
                    {hub.contact.phone}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadVcf}
                    className="tr-btn-press flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-full bg-[#212224] hover:bg-[#151617] text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Download
                      className="w-3.5 h-3.5 text-[#F5E0C0] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Save (.vcf)</span>
                  </button>
                  <a
                    href={`tel:${hub.contact.phone}`}
                    className="tr-btn-press flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-full bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E6E8E7] text-[#151617] text-[11px] sm:text-xs font-semibold whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Call Now</span>
                  </a>
                </div>
                {hub.contact.email && (
                  <a
                    href={`mailto:${hub.contact.email}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-[11px] transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#6A6D6B] font-medium">
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Email</span>
                    </span>
                    <span className="font-semibold text-[#151617] truncate">
                      {hub.contact.email}
                    </span>
                  </a>
                )}
              </div>
            )}

            {/* UPI Payment Bento Box */}
            {hub.upi && (
              <div className="tr-card-lift bg-white rounded-[22px] border border-white/80 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-2xl bg-[#F5E0C0] text-[#151617] flex items-center justify-center shrink-0">
                      <IndianRupee className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#151617]">
                        Pay via UPI
                        {hub.upi.fixedAmount ? ` · ₹${hub.upi.fixedAmount}` : ""}
                      </p>
                      <p className="text-[11px] text-[#6A6D6B] font-mono truncate">
                        {hub.upi.upiId}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={hub.upi.uri}
                    className="tr-btn-press flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-full bg-[#212224] hover:bg-[#151617] text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap"
                  >
                    <IndianRupee
                      className="w-3.5 h-3.5 text-[#F5E0C0] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Pay via App</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="tr-btn-press flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-full bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E6E8E7] text-[#151617] text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {copiedUpi ? (
                      <>
                        <Check
                          className="w-3.5 h-3.5 text-[#0F766E] shrink-0"
                          aria-hidden="true"
                        />
                        <span>Copied ✓</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Copy UPI ID</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Website / Digital Menu Bento Card */}
            {hub.website && (
              <a
                href={hub.website.url}
                target="_blank"
                rel="noopener noreferrer"
                className="tr-card-lift bg-white rounded-[22px] border border-white/80 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-2xl bg-[#D6E2FA] text-[#151617] flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#151617] truncate">
                      {hub.website.label}
                    </p>
                    <p className="text-[11px] text-[#6A6D6B] truncate font-mono">
                      {hub.website.url.replace(/^https?:\/\//, "")}
                    </p>
                  </div>
                </div>
                <ArrowUpRight
                  className="w-4 h-4 text-[#6A6D6B] shrink-0"
                  aria-hidden="true"
                />
              </a>
            )}
          </div>
        </aside>
      </div>

      <p className="text-center text-[11px] font-medium text-[#6A6D6B]">
        Powered by TapReview Suite · Smart Multi-Action QR
      </p>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <main className="min-h-screen bg-[#E4E6E5] text-[#151617] flex items-center justify-center p-3 sm:p-6">
      {content}
    </main>
  );
}
