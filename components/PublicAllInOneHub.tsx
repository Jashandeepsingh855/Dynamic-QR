"use client";

import { useState } from "react";
import {
  AtSign,
  Check,
  Copy,
  Download,
  ExternalLink,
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

interface PublicAllInOneHubProps {
  hub: ResolvedAllInOneHub;
  slug: string;
}

export function PublicAllInOneHub({ hub, slug }: PublicAllInOneHubProps) {
  const [copiedUpi, setCopiedUpi] = useState(false);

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
      // Fallback if clipboard API unavailable
    }
  }

  return (
    <main className="min-h-screen bg-[#E4E6E5] text-[#151617] flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-md bg-[#F4F5F4] rounded-[34px] border border-white/80 shadow-[0_28px_80px_-28px_rgba(21,22,23,0.22)] p-3 sm:p-4 space-y-3">
        {/* Matte Charcoal Identity Header */}
        <section className="rounded-[28px] bg-gradient-to-br from-[#2B2C2F] via-[#212224] to-[#17181A] text-white p-6 space-y-4 shadow-[0_20px_44px_-18px_rgba(21,22,23,0.45)]">
          <div className="flex items-start justify-between gap-3">
            <div className="w-16 h-16 rounded-2xl bg-white text-[#151617] flex items-center justify-center overflow-hidden font-heading text-lg font-extrabold shrink-0 shadow-sm">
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
            <span className="px-3 py-1 rounded-full bg-white/12 text-[#D9C096] text-[11px] font-bold inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All-in-One Hub</span>
            </span>
          </div>

          <div className="space-y-1">
            <h1 className="font-heading text-2xl sm:text-[26px] font-bold tracking-tight leading-tight">
              {hub.businessName}
            </h1>
            {hub.tagline && (
              <p className="text-sm text-[#D9C096] font-medium">{hub.tagline}</p>
            )}
            {hub.contact?.cityAddress && (
              <p className="text-xs text-white/70 inline-flex items-center gap-1.5 pt-0.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{hub.contact.cityAddress}</span>
              </p>
            )}
          </div>

          {hub.googleReviewUrl && (
            <a
              href={hub.googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tr-btn-press w-full py-3.5 px-5 rounded-full bg-[#F5E0C0] hover:bg-[#ECD0A6] text-[#151617] text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
            >
              <Star className="w-4 h-4 fill-amber-500 text-amber-600" aria-hidden="true" />
              <span>Rate Us on Google Reviews</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
            </a>
          )}
        </section>

        {/* Enabled Client Platforms & Actions */}
        <section className="space-y-2.5">
          {hub.contact && (
            <div className="bg-white rounded-[26px] border border-[#E6E8E7] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#151617]">
                  Save Business Contact
                </span>
                <span className="font-mono text-[11px] text-[#6A6D6B]">
                  {hub.contact.phone}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadVcf}
                  className="tr-btn-press flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-[#212224] hover:bg-[#151617] text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#F5E0C0]" aria-hidden="true" />
                  <span>Save (.vcf)</span>
                </button>
                <a
                  href={`tel:${hub.contact.phone}`}
                  className="tr-btn-press flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E6E8E7] text-[#151617] text-xs font-semibold"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Call Now</span>
                </a>
              </div>
              {hub.contact.email && (
                <a
                  href={`mailto:${hub.contact.email}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-xs transition-colors"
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

          {hub.whatsapp && (
            <a
              href={hub.whatsapp.url}
              target="_blank"
              rel="noopener noreferrer"
              className="tr-btn-press bg-white hover:bg-[#F9FAF9] rounded-[24px] border border-[#E6E8E7] p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-[#DDF5E5] text-[#0F766E] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#151617]">
                    Chat on WhatsApp
                  </p>
                  <p className="text-xs text-[#6A6D6B] truncate font-mono">
                    {hub.whatsapp.phone}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-[#212224] text-white text-xs font-semibold shrink-0">
                Message
              </span>
            </a>
          )}

          {hub.instagram && (
            <a
              href={hub.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="tr-btn-press bg-white hover:bg-[#F9FAF9] rounded-[24px] border border-[#E6E8E7] p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-[#FCE7F3] text-[#BE185D] flex items-center justify-center shrink-0">
                  <AtSign className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#151617]">
                    Follow on Instagram
                  </p>
                  <p className="text-xs text-[#6A6D6B] truncate font-mono">
                    @{hub.instagram.username}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-[#F4F5F4] border border-[#E6E8E7] text-[#151617] text-xs font-semibold inline-flex items-center gap-1 shrink-0">
                <span>Follow</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </span>
            </a>
          )}

          {hub.upi && (
            <div className="bg-white rounded-[26px] border border-[#E6E8E7] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-2xl bg-[#F5E0C0] text-[#151617] flex items-center justify-center shrink-0">
                    <IndianRupee className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#151617]">
                      Pay via UPI
                      {hub.upi.fixedAmount ? ` · ₹${hub.upi.fixedAmount}` : ""}
                    </p>
                    <p className="text-xs text-[#6A6D6B] font-mono truncate">
                      {hub.upi.upiId}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={hub.upi.uri}
                  className="tr-btn-press flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-[#212224] hover:bg-[#151617] text-white text-xs font-semibold"
                >
                  <IndianRupee className="w-3.5 h-3.5 text-[#F5E0C0]" aria-hidden="true" />
                  <span>Pay via App</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="tr-btn-press flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E6E8E7] text-[#151617] text-xs font-semibold cursor-pointer"
                >
                  {copiedUpi ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                      <span>Copied UPI ✓</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy UPI ID</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {hub.website && (
            <a
              href={hub.website.url}
              target="_blank"
              rel="noopener noreferrer"
              className="tr-btn-press bg-white hover:bg-[#F9FAF9] rounded-[24px] border border-[#E6E8E7] p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-[#D6E2FA] text-[#151617] flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#151617] truncate">
                    {hub.website.label}
                  </p>
                  <p className="text-xs text-[#6A6D6B] truncate font-mono">
                    {hub.website.url.replace(/^https?:\/\//, "")}
                  </p>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-[#6A6D6B] shrink-0" aria-hidden="true" />
            </a>
          )}
        </section>

        <p className="text-center text-[11px] font-medium text-[#6A6D6B] pb-1">
          Powered by TapReview Suite · Smart Multi-Action QR
        </p>
      </div>
    </main>
  );
}
