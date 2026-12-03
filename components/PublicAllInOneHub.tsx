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

  const card = (
    <div
      ref={containerRef}
      className={`w-full bg-[#F4F5F4] rounded-[28px] border border-white/85 shadow-[0_24px_64px_-24px_rgba(21,22,23,0.18)] ${
        embedded ? "p-3 space-y-2.5" : "max-w-md p-3.5 sm:p-4 space-y-2.5"
      }`}
    >
      {/* Compact Business Identity Header */}
      <header
        data-reveal-hero
        className="bg-white rounded-[22px] border border-[#E6E8E7] px-3.5 py-3 flex items-center gap-3"
      >
        <div className="w-12 h-12 rounded-2xl bg-[#212224] text-[#F5E0C0] flex items-center justify-center overflow-hidden font-heading text-sm font-extrabold shrink-0">
          {hub.logoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={hub.logoUrl}
              alt={hub.businessName}
              className="w-full h-full object-contain bg-white p-1"
            />
          ) : (
            initials
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-base sm:text-lg font-bold text-[#151617] tracking-tight truncate">
            {hub.businessName}
          </h1>
          {(hub.tagline || hub.contact?.cityAddress) && (
            <p className="text-[11px] text-[#6A6D6B] truncate flex items-center gap-1 mt-0.5">
              {hub.contact?.cityAddress && !hub.tagline && (
                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">
                {hub.tagline || hub.contact?.cityAddress}
              </span>
            </p>
          )}
        </div>

        <span className="px-2.5 py-1 rounded-full bg-[#F5E0C0] text-[#151617] text-[10px] font-bold shrink-0">
          {hub.enabledServices.length} Links
        </span>
      </header>

      {/* Primary Action: Google Review */}
      {hub.googleReviewUrl && (
        <a
          data-reveal-hero
          href={hub.googleReviewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="tr-btn-press rounded-[20px] bg-[#212224] hover:bg-[#151617] text-white px-4 py-3 flex items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#F5E0C0] text-[#151617] flex items-center justify-center shrink-0">
              <Star
                className="w-4 h-4 fill-amber-500 text-amber-600"
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold leading-tight">
                Rate Us on Google Reviews
              </p>
              <p className="text-[11px] text-white/65 truncate">
                Tap to leave a 5-star review
              </p>
            </div>
          </div>
          <ArrowUpRight
            className="w-4 h-4 text-[#F5E0C0] shrink-0"
            aria-hidden="true"
          />
        </a>
      )}

      {/* WhatsApp & Instagram Compact Strip */}
      {(hub.whatsapp || hub.instagram) && (
        <div
          data-reveal-hero
          className={`grid gap-2 ${
            hub.whatsapp && hub.instagram ? "grid-cols-2" : "grid-cols-1"
          }`}
        >
          {hub.whatsapp && (
            <a
              href={hub.whatsapp.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`tr-card-lift rounded-[20px] bg-[#F5E0C0] py-2.5 flex items-center justify-between gap-1.5 min-w-0 ${
                embedded ? "px-2.5" : "px-3"
              }`}
            >
              <div className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden">
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#212224] text-[#F5E0C0] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] sm:text-xs font-bold text-[#151617] leading-tight truncate">
                    WhatsApp
                  </p>
                  <p className="font-mono text-[10px] text-[#151617]/75 truncate">
                    {hub.whatsapp.phone}
                  </p>
                </div>
              </div>
              {!embedded && (
                <ArrowUpRight
                  className="w-3.5 h-3.5 text-[#151617]/70 shrink-0"
                  aria-hidden="true"
                />
              )}
            </a>
          )}

          {hub.instagram && (
            <a
              href={hub.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`tr-card-lift rounded-[20px] bg-[#D6E2FA] py-2.5 flex items-center justify-between gap-1.5 min-w-0 ${
                embedded ? "px-2.5" : "px-3"
              }`}
            >
              <div className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden">
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white text-[#151617] flex items-center justify-center shrink-0">
                  <AtSign className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] sm:text-xs font-bold text-[#151617] leading-tight truncate">
                    Instagram
                  </p>
                  <p className="font-mono text-[10px] text-[#151617]/75 truncate">
                    @{hub.instagram.username}
                  </p>
                </div>
              </div>
              {!embedded && (
                <ArrowUpRight
                  className="w-3.5 h-3.5 text-[#151617]/70 shrink-0"
                  aria-hidden="true"
                />
              )}
            </a>
          )}
        </div>
      )}

      {/* Save Contact & Call Compact Block */}
      {hub.contact && (
        <div
          data-reveal-hero
          className="bg-white rounded-[20px] border border-[#E6E8E7] px-3.5 py-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#151617]">Contact</span>
            <span className="font-mono text-[11px] text-[#6A6D6B] truncate">
              {hub.contact.phone}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadVcf}
              className="tr-btn-press flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-full bg-[#212224] hover:bg-[#151617] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download
                className="w-3.5 h-3.5 text-[#F5E0C0] shrink-0"
                aria-hidden="true"
              />
              <span>Save Contact</span>
            </button>
            <a
              href={`tel:${hub.contact.phone}`}
              className="tr-btn-press flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-full bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E6E8E7] text-[#151617] text-xs font-semibold whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Call Now</span>
            </a>
          </div>

          {hub.contact.email && (
            <a
              href={`mailto:${hub.contact.email}`}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-[11px] transition-colors"
            >
              <span className="inline-flex items-center gap-1 text-[#6A6D6B] font-medium">
                <Mail className="w-3 h-3" aria-hidden="true" />
                <span>Email</span>
              </span>
              <span className="font-semibold text-[#151617] truncate">
                {hub.contact.email}
              </span>
            </a>
          )}
        </div>
      )}

      {/* UPI Payment Compact Block */}
      {hub.upi && (
        <div
          data-reveal-hero
          className="bg-white rounded-[20px] border border-[#E6E8E7] px-3.5 py-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#F5E0C0] text-[#151617] flex items-center justify-center shrink-0">
                <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="text-xs font-bold text-[#151617] whitespace-nowrap">
                UPI Pay{hub.upi.fixedAmount ? ` · ₹${hub.upi.fixedAmount}` : ""}
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#6A6D6B] truncate">
              {hub.upi.upiId}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={hub.upi.uri}
              className="tr-btn-press flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-full bg-[#212224] hover:bg-[#151617] text-white text-xs font-semibold whitespace-nowrap"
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
              className="tr-btn-press flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-full bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E6E8E7] text-[#151617] text-xs font-semibold whitespace-nowrap cursor-pointer"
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

      {/* Website / Menu Compact Row */}
      {hub.website && (
        <a
          data-reveal-hero
          href={hub.website.url}
          target="_blank"
          rel="noopener noreferrer"
          className="tr-card-lift bg-white rounded-[20px] border border-[#E6E8E7] px-3.5 py-2.5 flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#D6E2FA] text-[#151617] flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#151617] truncate">
                {hub.website.label}
              </p>
              <p className="text-[10px] text-[#6A6D6B] truncate font-mono">
                {hub.website.url.replace(/^https?:\/\//, "")}
              </p>
            </div>
          </div>
          <ArrowUpRight
            className="w-3.5 h-3.5 text-[#6A6D6B] shrink-0"
            aria-hidden="true"
          />
        </a>
      )}

      <p className="text-center text-[10px] font-medium text-[#6A6D6B] pt-0.5">
        Tap any option · Powered by TapReview
      </p>
    </div>
  );

  if (embedded) {
    return card;
  }

  return (
    <main className="min-h-dvh bg-[#E4E6E5] text-[#151617] flex items-center justify-center p-2.5 sm:p-5">
      {card}
    </main>
  );
}
