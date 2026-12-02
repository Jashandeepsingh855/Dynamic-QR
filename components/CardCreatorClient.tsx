"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Wand2,
  ExternalLink,
  CheckCircle2,
  Download,
  Loader2,
  Star,
  Globe,
  RotateCcw,
  QrCode,
} from "lucide-react";
import {
  QR_COLOR_SWATCHES,
  QR_CORNER_STYLES,
  QR_DOT_STYLES,
  QR_GRADIENT_PRESETS,
  type QrColorMode,
  type QrCornerStyle,
  type QrDotStyle,
  type QrLogoBadgeShape,
} from "@/lib/types";
import {
  RESERVED_SLUGS,
  generateCardSlug,
  isPreviewDeploymentHost,
  isValidHexColor,
  normalizeDestinationUrl,
  sanitizeSlug,
} from "@/lib/cards";
import { createClient } from "@/lib/supabase/client";
import { downloadPrintReadyQrPng } from "@/lib/qr";
import { useOrigin } from "@/lib/useOrigin";
import { useEditorialReveal } from "@/lib/useEditorialReveal";
import { AppShell } from "./AppShell";
import { LogoUploader } from "./LogoUploader";
import { QrCodePreview } from "./QrCodePreview";
import { useToast } from "./ToastProvider";

interface CardCreatorClientProps {
  userId: string;
  userEmail: string;
}

export function CardCreatorClient({
  userId,
  userEmail,
}: CardCreatorClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { showToast } = useToast();

  const [slug, setSlug] = useState("card-101");
  const [businessName, setBusinessName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [qrColor, setQrColor] = useState("#151617");
  const [hexInput, setHexInput] = useState("#151617");
  const [colorMode, setColorMode] = useState<QrColorMode>("solid");
  const [gradientColor, setGradientColor] = useState("#C2410C");
  const [gradientHexInput, setGradientHexInput] = useState("#C2410C");
  const [dotStyle, setDotStyle] = useState<QrDotStyle>("rounded");
  const [cornerStyle, setCornerStyle] = useState<QrCornerStyle>("extra-rounded");
  const [logoBadgeShape, setLogoBadgeShape] = useState<QrLogoBadgeShape>("rounded");
  const [qrLabel, setQrLabel] = useState("");
  const [labelManuallyEdited, setLabelManuallyEdited] = useState(false);

  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [qrMode, setQrMode] = useState<"dynamic" | "direct">("dynamic");

  useEditorialReveal(containerRef, `${qrMode}-${colorMode}`);

  const origin = useOrigin();
  const isPreviewHost = isPreviewDeploymentHost(origin);

  const displayHost = origin.replace(/^https?:\/\//, "");
  const cleanSlug = sanitizeSlug(slug) || "your-slug";
  const liveCardUrl = `${origin}/${cleanSlug}`;
  const normalizedDest = normalizeDestinationUrl(destinationUrl);
  const qrEncodedUrl =
    qrMode === "direct" && normalizedDest ? normalizedDest : liveCardUrl;
  const effectiveLabel =
    qrLabel.trim() ||
    (businessName.trim()
      ? `Review ${businessName.trim()}`
      : "Review Our Business");

  function handleBusinessNameChange(value: string) {
    setBusinessName(value);
    if (!labelManuallyEdited) {
      setQrLabel(value.trim() ? `Review ${value.trim()}` : "");
    }
  }

  function handleColorSelect(hex: string) {
    setQrColor(hex);
    setHexInput(hex.toUpperCase());
  }

  function handleAutoGenerateSlug() {
    const next = generateCardSlug(businessName);
    setSlug(next);
  }

  function handleTestLink() {
    const safeUrl = normalizeDestinationUrl(destinationUrl);
    if (!safeUrl) {
      showToast("Enter a valid destination URL to test.", "error");
      return;
    }
    window.open(safeUrl, "_blank", "noopener,noreferrer");
  }

  function handleReset() {
    setSlug(generateCardSlug());
    setBusinessName("");
    setClientPhone("");
    setDestinationUrl("");
    setLogoUrl(null);
    setQrColor("#151617");
    setHexInput("#151617");
    setColorMode("solid");
    setGradientColor("#C2410C");
    setGradientHexInput("#C2410C");
    setDotStyle("rounded");
    setCornerStyle("extra-rounded");
    setLogoBadgeShape("rounded");
    setQrLabel("");
    setLabelManuallyEdited(false);
  }

  function handlePreviewQr() {
    if (!normalizeDestinationUrl(destinationUrl)) {
      showToast("Enter a valid Google Review URL first.", "error");
      return;
    }
    if (!businessName.trim()) {
      showToast("Enter a Business Name first.", "error");
      return;
    }
    const el = document.getElementById("qr-preview-panel");
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    showToast(`QR code ready for ${displayHost}/${cleanSlug}`);
  }

  async function handleSaveCard(e: FormEvent) {
    e.preventDefault();

    const finalSlug = sanitizeSlug(slug);
    if (!finalSlug || finalSlug.length < 2) {
      showToast("Slug must be at least 2 URL-safe characters.", "error");
      return;
    }
    if (RESERVED_SLUGS.has(finalSlug)) {
      showToast(`"${finalSlug}" is a reserved system path.`, "error");
      return;
    }

    const cleanName = businessName.trim();
    if (!cleanName) {
      showToast("Business name is required.", "error");
      return;
    }

    const safeUrl = normalizeDestinationUrl(destinationUrl);
    if (!safeUrl) {
      showToast("Enter a valid Google Review destination URL.", "error");
      return;
    }

    const finalColor = isValidHexColor(qrColor) ? qrColor : "#151617";

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("cards").insert({
        user_id: userId,
        slug: finalSlug,
        business_name: cleanName,
        client_phone: clientPhone.trim() || null,
        destination_url: safeUrl,
        logo_url: logoUrl,
        qr_color: finalColor,
        qr_label: effectiveLabel,
        is_active: true,
      });

      if (error) {
        if (error.code === "23505") {
          throw new Error(
            `Slug "/${finalSlug}" is already taken. Click Auto-Generate ID or choose another.`
          );
        }
        throw error;
      }

      showToast("Card & dynamic link saved to cloud!");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save card.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadPng() {
    setDownloading(true);
    try {
      await downloadPrintReadyQrPng({
        url: qrEncodedUrl,
        qrColor,
        colorMode,
        gradientColor,
        dotStyle,
        cornerStyle,
        logoUrl,
        logoBadgeShape,
        labelText: effectiveLabel,
        slug: cleanSlug,
      });
      showToast("Print-ready 1000×1200px PNG downloaded.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to export PNG.",
        "error"
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <AppShell userEmail={userEmail}>
      <div ref={containerRef} className="space-y-6 pb-8">
        {/* Top Studio Context Bar */}
        <div
          data-reveal-hero
          className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E6E8E7]"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs text-[#6A6D6B]">
              <Link
                href="/dashboard"
                className="hover:text-[#151617] font-medium transition-colors"
              >
                Standees
              </Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-[#151617] font-bold">
                New Dynamic Standee
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#151617] tracking-[-0.03em]">
                Standee &amp; QR Studio
              </h1>
              <span className="px-3 py-1 rounded-full bg-[#F5E0C0] text-[#151617] text-[11px] font-bold">
                High ECC (H)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("qr-preview-panel")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className="lg:hidden col-span-2 tr-btn-press inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F5E0C0] hover:bg-[#ECD0A6] text-[#151617] text-xs font-bold cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Jump to Live QR Preview</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="tr-btn-press justify-center inline-flex items-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-full bg-white border border-[#E6E8E7] text-[#151617] hover:bg-[#EAECEB] text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Form</span>
            </button>
            <button
              type="button"
              onClick={handleTestLink}
              className="tr-btn-press justify-center inline-flex items-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-full bg-white border border-[#E6E8E7] text-[#151617] hover:bg-[#EAECEB] text-xs font-semibold cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Test Link</span>
            </button>
          </div>
        </div>

        {/* Split-Screen Grid (7 Left / 5 Right Elevated Stone Preview Sheet) */}
        <div className="grid grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Configuration Form */}
          <form
            id="create-card-form"
            onSubmit={handleSaveCard}
            className="col-span-12 lg:col-span-7 flex flex-col gap-5 min-w-0"
          >
            {/* Section 1: Routing & Slug */}
            <section
              data-reveal-hero
              className="bg-white border border-[#E6E8E7] rounded-[28px] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-[#E6E8E7]">
                <span className="flex items-center justify-center w-8 h-8 rounded-full bg-[#212224] text-[#F5E0C0] text-xs font-bold">
                  1
                </span>
                <div>
                  <h2 className="font-heading text-base font-bold text-[#151617]">
                    Card Routing &amp; Slug Identification
                  </h2>
                  <p className="text-xs text-[#6A6D6B]">
                    Permanent URL redirect mapped to NFC chip &amp; dynamic QR
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="card-slug"
                    className="text-xs font-semibold text-[#151617]"
                  >
                    Card Slug *
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoGenerateSlug}
                    className="tr-btn-press inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5E0C0] hover:bg-[#ECD0A6] text-[#151617] text-[11px] font-bold cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Auto-Generate ID</span>
                  </button>
                </div>

                <div className="flex rounded-2xl border border-[#E6E8E7] overflow-hidden bg-[#F4F5F4] focus-within:bg-white focus-within:border-[#151617] transition-colors">
                  <span className="inline-flex items-center px-3 py-2.5 bg-[#EAECEB] font-mono text-xs text-[#6A6D6B] select-none border-r border-[#E6E8E7] max-w-[140px] sm:max-w-none truncate shrink-0">
                    {displayHost}/
                  </span>
                  <input
                    id="card-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(sanitizeSlug(e.target.value))}
                    placeholder="card-101"
                    className="flex-1 min-w-0 px-3 py-2.5 font-mono text-sm text-[#151617] bg-transparent focus:outline-none font-semibold"
                  />
                </div>
                <p className="text-xs text-[#6A6D6B] flex items-start sm:items-center gap-1.5">
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                  <span className="break-all">
                    Live NFC URL:{" "}
                    <code className="font-mono text-[#151617] font-semibold">
                      {liveCardUrl}
                    </code>
                  </span>
                </p>
                {displayHost.startsWith("localhost") && (
                  <p className="text-[11px] text-[#6A6D6B] bg-[#F5E0C0]/55 px-3 py-1.5 rounded-xl">
                    Note: localhost URLs only open on this computer. Deploy to
                    production for live phone scans.
                  </p>
                )}
                {isPreviewHost && (
                  <p className="text-[11px] text-[#6A6D6B] bg-[#F5E0C0]/55 px-3 py-1.5 rounded-xl">
                    Preview deployment detected. Set{" "}
                    <code className="font-mono">NEXT_PUBLIC_SITE_URL</code> so QR
                    codes point to your canonical domain.
                  </p>
                )}
              </div>

              <div className="space-y-1.5 pt-1">
                <label
                  htmlFor="dest-url"
                  className="block text-xs font-semibold text-[#151617]"
                >
                  Destination Google Review URL *
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Globe
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6A6D6B]"
                      aria-hidden="true"
                    />
                    <input
                      id="dest-url"
                      type="url"
                      required
                      value={destinationUrl}
                      onChange={(e) => setDestinationUrl(e.target.value)}
                      placeholder="https://g.page/r/your-business/review"
                      className="w-full pl-9 pr-3 py-2.5 rounded-2xl font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleTestLink}
                    className="tr-btn-press justify-center px-4 py-2.5 sm:py-2 rounded-full bg-[#F4F5F4] border border-[#E6E8E7] hover:bg-[#EAECEB] text-[#151617] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <span>Test Link</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </section>

            {/* Section 2: Client Business Profile */}
            <section
              data-reveal-section
              className="bg-white border border-[#E6E8E7] rounded-[28px] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-[#E6E8E7]">
                <span className="flex items-center justify-center w-8 h-8 rounded-full bg-[#D6E2FA] text-[#151617] text-xs font-bold">
                  2
                </span>
                <div>
                  <h2 className="font-heading text-base font-bold text-[#151617]">
                    Client Business Profile
                  </h2>
                  <p className="text-xs text-[#6A6D6B]">
                    Stored in Supabase for quick search and client tracking
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="business-name"
                    className="block text-xs font-semibold text-[#151617]"
                  >
                    Business Name *
                  </label>
                  <input
                    id="business-name"
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => handleBusinessNameChange(e.target.value)}
                    placeholder="e.g. Royal Dental Clinic"
                    className="w-full px-3.5 py-2.5 rounded-2xl text-sm text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="client-phone"
                    className="block text-xs font-semibold text-[#151617]"
                  >
                    Client Phone / Notes
                  </label>
                  <input
                    id="client-phone"
                    type="text"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+91 98765 00000 · Counter Standee"
                    className="w-full px-3.5 py-2.5 rounded-2xl text-sm text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none transition-colors"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Custom QR & Print Appearance */}
            <section
              data-reveal-section
              className="bg-white border border-[#E6E8E7] rounded-[28px] p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-[#E6E8E7]">
                <span className="flex items-center justify-center w-8 h-8 rounded-full bg-[#F5E0C0] text-[#151617] text-xs font-bold">
                  3
                </span>
                <div>
                  <h2 className="font-heading text-base font-bold text-[#151617]">
                    Custom QR &amp; Print Appearance
                  </h2>
                  <p className="text-xs text-[#6A6D6B]">
                    High-contrast styling for PVC card &amp; table standee
                    printing
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#151617]">
                    Upload Business Logo (Centered Badge)
                  </label>
                  <div className="inline-flex rounded-full bg-[#EAECEB] p-0.5">
                    {(["rounded", "circle"] as const).map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() => setLogoBadgeShape(shape)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize transition-all cursor-pointer ${
                          logoBadgeShape === shape
                            ? "bg-[#212224] text-white shadow-xs"
                            : "text-[#6A6D6B] hover:text-[#151617]"
                        }`}
                      >
                        {shape}
                      </button>
                    ))}
                  </div>
                </div>
                <LogoUploader
                  value={logoUrl}
                  onChange={setLogoUrl}
                  userId={userId}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#151617]">
                    QR Dot Style
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {QR_DOT_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setDotStyle(style.id)}
                        className={`px-3 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          dotStyle === style.id
                            ? "bg-[#212224] text-white"
                            : "bg-[#F4F5F4] border border-[#E6E8E7] text-[#6A6D6B] hover:text-[#151617]"
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#151617]">
                    Corner Eye Style
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {QR_CORNER_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setCornerStyle(style.id)}
                        className={`px-2 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          cornerStyle === style.id
                            ? "bg-[#212224] text-white"
                            : "bg-[#F4F5F4] border border-[#E6E8E7] text-[#6A6D6B] hover:text-[#151617]"
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#151617]">
                    QR Dot Color
                  </label>
                  <div className="inline-flex rounded-full bg-[#EAECEB] p-0.5">
                    {(["solid", "gradient"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setColorMode(mode)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize transition-all cursor-pointer ${
                          colorMode === mode
                            ? "bg-[#212224] text-white shadow-xs"
                            : "text-[#6A6D6B] hover:text-[#151617]"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {colorMode === "solid" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {QR_COLOR_SWATCHES.map((swatch) => {
                      const selected =
                        qrColor.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => handleColorSelect(swatch.hex)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-full bg-white text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? "border-2 border-[#151617] text-[#151617]"
                              : "border border-[#E6E8E7] text-[#6A6D6B] hover:border-[#151617]/40"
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

                    <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto sm:ml-auto pt-1 sm:pt-0">
                      <span className="sm:hidden text-xs font-semibold text-[#6A6D6B]">
                        Custom hex
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          aria-label="Pick custom QR color"
                          value={isValidHexColor(qrColor) ? qrColor : "#151617"}
                          onChange={(e) => handleColorSelect(e.target.value)}
                          className="w-9 h-9 rounded-full border border-[#E6E8E7] cursor-pointer bg-white p-0.5"
                        />
                        <input
                          type="text"
                          maxLength={7}
                          aria-label="Custom hex color code"
                          value={hexInput}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setHexInput(val);
                            if (isValidHexColor(val)) setQrColor(val);
                          }}
                          className="w-24 px-2.5 py-2 rounded-full bg-[#F4F5F4] border border-[#E6E8E7] font-mono text-xs text-[#151617] uppercase font-semibold text-center focus:bg-white focus:border-[#151617] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {QR_GRADIENT_PRESETS.map((preset) => {
                        const selected =
                          qrColor.toLowerCase() === preset.start.toLowerCase() &&
                          gradientColor.toLowerCase() === preset.end.toLowerCase();
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => {
                              handleColorSelect(preset.start);
                              setGradientColor(preset.end);
                              setGradientHexInput(preset.end);
                            }}
                            className={`flex items-center gap-2 px-3 py-2 rounded-full bg-white text-xs font-semibold transition-colors cursor-pointer ${
                              selected
                                ? "border-2 border-[#151617] text-[#151617]"
                                : "border border-[#E6E8E7] text-[#6A6D6B] hover:border-[#151617]/40"
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full"
                              style={{
                                background: `linear-gradient(135deg, ${preset.start}, ${preset.end})`,
                              }}
                            />
                            <span>{preset.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-3 pt-1">
                      <div className="flex items-center justify-between sm:justify-start gap-2">
                        <span className="text-[11px] font-semibold text-[#6A6D6B]">
                          Start
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="Gradient start color"
                            value={isValidHexColor(qrColor) ? qrColor : "#151617"}
                            onChange={(e) => handleColorSelect(e.target.value)}
                            className="w-8 h-8 rounded-full border border-[#E6E8E7] cursor-pointer bg-white p-0.5"
                          />
                          <input
                            type="text"
                            maxLength={7}
                            aria-label="Gradient start hex code"
                            value={hexInput}
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              setHexInput(val);
                              if (isValidHexColor(val)) setQrColor(val);
                            }}
                            className="w-22 px-2 py-1.5 rounded-full bg-[#F4F5F4] border border-[#E6E8E7] font-mono text-xs text-[#151617] uppercase font-semibold text-center"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-start gap-2">
                        <span className="text-[11px] font-semibold text-[#6A6D6B]">
                          End
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="Gradient end color"
                            value={
                              isValidHexColor(gradientColor)
                                ? gradientColor
                                : "#C2410C"
                            }
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              setGradientColor(val);
                              setGradientHexInput(val);
                            }}
                            className="w-8 h-8 rounded-full border border-[#E6E8E7] cursor-pointer bg-white p-0.5"
                          />
                          <input
                            type="text"
                            maxLength={7}
                            aria-label="Gradient end hex code"
                            value={gradientHexInput}
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              setGradientHexInput(val);
                              if (isValidHexColor(val)) setGradientColor(val);
                            }}
                            className="w-22 px-2 py-1.5 rounded-full bg-[#F4F5F4] border border-[#E6E8E7] font-mono text-xs text-[#151617] uppercase font-semibold text-center"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="bottom-label"
                  className="block text-xs font-semibold text-[#151617]"
                >
                  Bottom Label Text
                </label>
                <input
                  id="bottom-label"
                  type="text"
                  value={qrLabel}
                  onChange={(e) => {
                    setLabelManuallyEdited(true);
                    setQrLabel(e.target.value);
                  }}
                  placeholder={
                    businessName.trim()
                      ? `Review ${businessName.trim()}`
                      : "Review [Business Name]"
                  }
                  className="w-full px-3.5 py-2.5 rounded-2xl text-sm text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none transition-colors"
                />
              </div>
            </section>

            {/* Form Bottom Action Bar */}
            <div className="bg-white border border-[#E6E8E7] rounded-[26px] p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={handlePreviewQr}
                className="tr-btn-press w-full sm:w-auto justify-center px-4 py-2.5 rounded-full bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E6E8E7] text-[#151617] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>Generate QR Preview</span>
              </button>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownloadPng}
                  className="tr-btn-press w-full sm:w-auto justify-center px-4 py-2.5 rounded-full bg-white border border-[#E6E8E7] hover:bg-[#EAECEB] text-[#151617] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {downloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#6A6D6B]" aria-hidden="true" />
                  )}
                  <span>Download PNG</span>
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="tr-btn-press w-full sm:w-auto justify-center px-5 py-2.5 rounded-full bg-[#212224] hover:bg-[#151617] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Saving Card...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#F5E0C0]" aria-hidden="true" />
                      <span>Save Card &amp; Generate Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* RIGHT COLUMN: Sticky Elevated Stone Sheet Live Preview */}
          <div
            id="qr-preview-panel"
            data-reveal-hero
            className="col-span-12 lg:col-span-5 lg:sticky lg:top-6 space-y-4 min-w-0"
          >
            <div className="bg-[#EAECEB] rounded-[30px] p-5 sm:p-6 space-y-5 shadow-[0_18px_48px_-24px_rgba(21,22,23,0.16)]">
              <div className="w-10 h-1 rounded-full bg-[#B9BCBA] mx-auto" />

              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-lg font-bold text-[#151617]">
                    Live Print-Ready Preview
                  </h3>
                  <p className="text-xs text-[#6A6D6B]">
                    1000×1200px PNG export · ECC (H)
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#F5E0C0] text-[#151617] text-[11px] font-bold">
                  Save to Activate
                </span>
              </div>

              {/* QR Target Mode Switch */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 p-1 rounded-full bg-white border border-[#E6E8E7]">
                  <button
                    type="button"
                    onClick={() => setQrMode("dynamic")}
                    className={`py-1.5 px-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      qrMode === "dynamic"
                        ? "bg-[#212224] text-white shadow-xs"
                        : "text-[#6A6D6B] hover:text-[#151617]"
                    }`}
                  >
                    Dynamic Redirect
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrMode("direct")}
                    className={`py-1.5 px-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      qrMode === "direct"
                        ? "bg-[#212224] text-white shadow-xs"
                        : "text-[#6A6D6B] hover:text-[#151617]"
                    }`}
                  >
                    Direct Google Link
                  </button>
                </div>
                <p className="text-[11px] text-[#6A6D6B]">
                  {qrMode === "direct"
                    ? normalizedDest
                      ? "QR opens your Google link directly (skips redirect server; scan count won't track)."
                      : "Enter a Destination Google Review URL above to encode it directly."
                    : "QR opens your domain /slug and redirects to your Google link."}
                </p>
              </div>

              {/* Physical Standee Mockup Frame */}
              <div className="relative w-full max-w-[350px] mx-auto rounded-[26px] bg-white border border-white p-6 flex flex-col items-center text-center gap-4 shadow-sm">
                <div className="w-full flex items-center justify-between">
                  <span className="font-heading text-xs font-extrabold text-[#151617]">
                    TR<span className="text-[#C79C5B]">+</span> TapReview Suite
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#D6E2FA] text-[#151617] text-[10px] font-bold">
                    NFC + QR
                  </span>
                </div>

                <p className="text-[11px] font-medium text-[#6A6D6B]">
                  Tap phone here or scan QR
                </p>

                <div className="p-3 bg-[#F4F5F4] rounded-2xl border border-[#E6E8E7]">
                  <QrCodePreview
                    url={qrEncodedUrl}
                    color={qrColor}
                    colorMode={colorMode}
                    gradientColor={gradientColor}
                    dotStyle={dotStyle}
                    cornerStyle={cornerStyle}
                    logoUrl={logoUrl}
                    logoBadgeShape={logoBadgeShape}
                    size={196}
                  />
                </div>

                <div className="space-y-1 w-full">
                  <h4 className="font-heading text-sm font-bold text-[#151617] truncate">
                    {effectiveLabel}
                  </h4>
                  <div className="flex items-center justify-center gap-1 text-amber-500">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-3.5 h-3.5 fill-amber-400 text-amber-500"
                        aria-hidden="true"
                      />
                    ))}
                    <span className="text-[11px] font-medium text-[#6A6D6B] ml-1">
                      Google Reviews
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[#6A6D6B] truncate pt-0.5">
                    {qrMode === "direct" && normalizedDest
                      ? normalizedDest.replace(/^https?:\/\//, "")
                      : `${displayHost}/${cleanSlug}`}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2.5">
                <button
                  type="submit"
                  form="create-card-form"
                  disabled={saving}
                  className="tr-btn-press w-full py-3 px-5 rounded-full bg-[#212224] hover:bg-[#151617] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Saving Card &amp; Link...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#F5E0C0]" aria-hidden="true" />
                      <span>Save Card &amp; Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownloadPng}
                  className="tr-btn-press w-full py-2.5 px-4 rounded-full bg-white hover:bg-[#F4F5F4] border border-[#E6E8E7] text-[#151617] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {downloading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Rendering 1000×1200px PNG...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 text-[#6A6D6B]" aria-hidden="true" />
                      <span>Download Print-Ready PNG (1000×1200px)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
