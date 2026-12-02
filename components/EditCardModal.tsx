"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  X,
  ExternalLink,
  Save,
  Download,
  Loader2,
  Bolt,
  Store,
  Phone,
  Globe,
} from "lucide-react";
import { Card, QR_COLOR_SWATCHES } from "@/lib/types";
import { isValidHexColor, normalizeDestinationUrl } from "@/lib/cards";
import { createClient } from "@/lib/supabase/client";
import { downloadPrintReadyQrPng } from "@/lib/qr";
import { LogoUploader } from "./LogoUploader";
import { QrCodePreview } from "./QrCodePreview";
import { useToast } from "./ToastProvider";

interface EditCardModalProps {
  card: Card;
  userId: string;
  origin: string;
  onClose: () => void;
  onSaved: (updated: Card) => void;
}

export function EditCardModal({
  card,
  userId,
  origin,
  onClose,
  onSaved,
}: EditCardModalProps) {
  const { showToast } = useToast();
  const [businessName, setBusinessName] = useState(card.business_name);
  const [clientPhone, setClientPhone] = useState(card.client_phone ?? "");
  const [destinationUrl, setDestinationUrl] = useState(card.destination_url);
  const [qrColor, setQrColor] = useState(card.qr_color || "#0F172A");
  const [hexInput, setHexInput] = useState(
    (card.qr_color || "#0F172A").toUpperCase()
  );
  const [qrLabel, setQrLabel] = useState(
    card.qr_label ?? `Review ${card.business_name}`
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(card.logo_url);
  const [isActive, setIsActive] = useState(card.is_active);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const cardUrl = `${origin}/${card.slug}`;

  function handleColorSelect(hex: string) {
    setQrColor(hex);
    setHexInput(hex.toUpperCase());
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const cleanName = businessName.trim();
    if (!cleanName) {
      showToast("Business name is required.", "error");
      return;
    }

    const safeUrl = normalizeDestinationUrl(destinationUrl);
    if (!safeUrl) {
      showToast("Enter a valid http:// or https:// destination URL.", "error");
      return;
    }

    const finalColor = isValidHexColor(qrColor) ? qrColor : "#0F172A";

    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("cards")
        .update({
          business_name: cleanName,
          client_phone: clientPhone.trim() || null,
          destination_url: safeUrl,
          logo_url: logoUrl,
          qr_color: finalColor,
          qr_label: qrLabel.trim() || `Review ${cleanName}`,
          is_active: isActive,
        })
        .eq("id", card.id)
        .eq("user_id", userId)
        .select()
        .single();

      if (error) throw error;
      showToast("Card updated and synced to cloud.");
      onSaved(data as Card);
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update card.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadQr() {
    setDownloading(true);
    try {
      await downloadPrintReadyQrPng({
        url: cardUrl,
        qrColor,
        logoUrl,
        labelText: qrLabel.trim() || `Review ${businessName}`,
        slug: card.slug,
      });
      showToast("Downloaded updated 1000×1200px print QR.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not export PNG.",
        "error"
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/65 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-lenis-prevent
        className="relative w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[calc(100vh-3rem)]"
      >
        <div className="h-1 w-full bg-[#2563EB]" />

        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-100 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-heading text-lg font-bold text-slate-900 tracking-tight">
                Edit Card — {card.business_name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="font-mono text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                  /{card.slug}
                </span>
                <span className="text-slate-300">•</span>
                <span className="font-mono text-[11px] text-slate-600">
                  {card.scan_count} total scans
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg p-1.5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg flex items-start gap-2.5 text-xs text-slate-600">
            <Bolt className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <p>
              <strong className="text-slate-900 font-semibold">
                Changes update instantly in the cloud.
              </strong>{" "}
              Physical NFC cards and printed QR codes keep the same{" "}
              <code className="font-mono text-slate-800">/{card.slug}</code>{" "}
              link.
            </p>
          </div>
        </div>

        {/* Form Body */}
        <form
          id="edit-card-form"
          onSubmit={handleSave}
          className="px-6 py-4 overflow-y-auto space-y-4 flex-1"
        >
          {/* Destination URL */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-dest-url"
              className="block text-xs font-semibold text-slate-800"
            >
              Destination Google Review URL *
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Globe className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="edit-dest-url"
                  type="url"
                  required
                  value={destinationUrl}
                  onChange={(e) => setDestinationUrl(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <a
                href={normalizeDestinationUrl(destinationUrl) || "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Test</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-business-name"
                className="block text-xs font-semibold text-slate-800"
              >
                Business Name *
              </label>
              <div className="relative">
                <Store className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="edit-business-name"
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-client-phone"
                className="block text-xs font-semibold text-slate-800"
              >
                Client Phone / Notes
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="edit-client-phone"
                  type="text"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="+1 555-0192"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Logo Uploader */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Business Logo (Center QR Badge)
            </label>
            <LogoUploader
              value={logoUrl}
              onChange={setLogoUrl}
              userId={userId}
            />
          </div>

          {/* QR Color & Label + Mini Live Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center pt-1">
            <div className="sm:col-span-2 space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  QR Dot Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {QR_COLOR_SWATCHES.map((swatch) => {
                    const selected =
                      qrColor.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => handleColorSelect(swatch.hex)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white text-xs font-semibold transition-all ${
                          selected
                            ? "border-2 border-[#2563EB]"
                            : "border border-slate-200 hover:border-slate-400"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span>{swatch.name}</span>
                      </button>
                    );
                  })}
                  <input
                    type="text"
                    maxLength={7}
                    value={hexInput}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setHexInput(val);
                      if (isValidHexColor(val)) setQrColor(val);
                    }}
                    aria-label="Custom QR hex color"
                    className="w-20 px-2 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs font-semibold text-center"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-qr-label"
                  className="block text-xs font-semibold text-slate-800"
                >
                  QR Bottom Label
                </label>
                <input
                  id="edit-qr-label"
                  type="text"
                  value={qrLabel}
                  onChange={(e) => setQrLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 bg-slate-50">
              <QrCodePreview
                url={cardUrl}
                color={qrColor}
                logoUrl={logoUrl}
                size={112}
              />
              <span className="mt-1.5 text-[10px] font-mono text-slate-500 truncate max-w-full">
                {qrLabel || `Review ${businessName}`}
              </span>
            </div>
          </div>

          {/* Card Status Radio */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-800">
              Card Activation Status
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsActive(true)}
                className={`flex items-center gap-2.5 p-3 rounded-lg border text-left transition-all ${
                  isActive
                    ? "border-emerald-300 bg-emerald-50/70"
                    : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isActive ? "bg-[#10B981]" : "bg-slate-300"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Active (Live)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Redirects to Google Review
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsActive(false)}
                className={`flex items-center gap-2.5 p-3 rounded-lg border text-left transition-all ${
                  !isActive
                    ? "border-amber-300 bg-amber-50/70"
                    : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    !isActive ? "bg-amber-500" : "bg-slate-300"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-slate-900">Paused</p>
                  <p className="text-[11px] text-slate-500">
                    Shows fallback notice
                  </p>
                </div>
              </button>
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadQr}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            {downloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Download Updated QR PNG</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-card-form"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{saving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
