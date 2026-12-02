"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Wand2,
  ExternalLink,
  CheckCircle2,
  Download,
  Loader2,
  Nfc,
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
  const router = useRouter();
  const { showToast } = useToast();

  const [slug, setSlug] = useState("card-101");
  const [businessName, setBusinessName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [qrColor, setQrColor] = useState("#0F172A");
  const [hexInput, setHexInput] = useState("#0F172A");
  const [colorMode, setColorMode] = useState<QrColorMode>("solid");
  const [gradientColor, setGradientColor] = useState("#2563EB");
  const [gradientHexInput, setGradientHexInput] = useState("#2563EB");
  const [dotStyle, setDotStyle] = useState<QrDotStyle>("rounded");
  const [cornerStyle, setCornerStyle] = useState<QrCornerStyle>("extra-rounded");
  const [logoBadgeShape, setLogoBadgeShape] = useState<QrLogoBadgeShape>("rounded");
  const [qrLabel, setQrLabel] = useState("");
  const [labelManuallyEdited, setLabelManuallyEdited] = useState(false);

  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [qrMode, setQrMode] = useState<"dynamic" | "direct">("dynamic");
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
    setQrColor("#0F172A");
    setHexInput("#0F172A");
    setColorMode("solid");
    setGradientColor("#2563EB");
    setGradientHexInput("#2563EB");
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

    const finalColor = isValidHexColor(qrColor) ? qrColor : "#0F172A";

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
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Top Studio Context Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
              <Link
                href="/dashboard"
                className="hover:text-slate-900 transition-colors"
              >
                Cards Vault
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-slate-800 font-semibold">
                New Dynamic Card
              </span>
            </div>
            <div className="flex items-center gap-3">
              <h1 className="font-heading text-2xl font-bold text-slate-900 tracking-tight">
                Card Creator &amp; QR Studio
              </h1>
              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-[11px] font-semibold">
                High ECC (H)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Form</span>
            </button>
            <button
              type="button"
              onClick={handleTestLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Test Link</span>
            </button>
          </div>
        </div>

        {/* Split-Screen Grid (7 Left / 5 Right) */}
        <div className="grid grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* LEFT COLUMN: Configuration Form */}
          <form
            id="create-card-form"
            onSubmit={handleSaveCard}
            className="col-span-12 lg:col-span-7 flex flex-col gap-5 min-w-0"
          >
            {/* Section 1: Routing & Slug */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="flex items-center justify-center w-7 h-7 rounded-md bg-[#2563EB] text-white text-xs font-bold">
                    1
                  </span>
                  <div>
                    <h2 className="font-heading text-base font-bold text-slate-900">
                      Card Routing &amp; Slug Identification
                    </h2>
                    <p className="text-xs text-slate-500">
                      Permanent URL redirect mapped to NFC chip &amp; dynamic QR
                    </p>
                  </div>
                </div>
              </div>

              {/* Card Slug */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="card-slug"
                    className="text-xs font-semibold text-slate-800"
                  >
                    Card Slug *
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoGenerateSlug}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[11px] font-semibold hover:bg-slate-200 transition-colors"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Auto-Generate ID</span>
                  </button>
                </div>

                <div className="flex rounded-lg border border-slate-300 overflow-hidden bg-white focus-within:border-[#2563EB]">
                  <span className="inline-flex items-center px-2.5 sm:px-3 py-2 bg-slate-50 font-mono text-xs text-slate-500 select-none border-r border-slate-300 max-w-[140px] sm:max-w-none truncate shrink-0">
                    {displayHost}/
                  </span>
                  <input
                    id="card-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(sanitizeSlug(e.target.value))}
                    placeholder="card-101"
                    className="flex-1 min-w-0 px-3 py-2 font-mono text-sm text-slate-900 bg-white focus:outline-none font-semibold"
                  />
                </div>
                <p className="text-xs text-slate-500 flex items-start sm:items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5 sm:mt-0" />
                  <span className="break-all">
                    Live NFC URL:{" "}
                    <code className="font-mono text-slate-800 font-medium">
                      {liveCardUrl}
                    </code>
                  </span>
                </p>
                {displayHost.startsWith("localhost") && (
                  <p className="text-[11px] text-amber-700">
                    Note: localhost URLs only open on this computer. Deploy to
                    Vercel with Deployment Protection disabled for phone scans.
                  </p>
                )}
                {isPreviewHost && (
                  <p className="text-[11px] text-amber-700">
                    Preview deployment detected. Set{" "}
                    <code className="font-mono">NEXT_PUBLIC_SITE_URL</code> or
                    open your production domain so QR codes never encode a
                    preview URL.
                  </p>
                )}
              </div>

              {/* Destination URL */}
              <div className="space-y-1.5 pt-1">
                <label
                  htmlFor="dest-url"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Destination Google Review URL *
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Globe className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="dest-url"
                      type="url"
                      required
                      value={destinationUrl}
                      onChange={(e) => setDestinationUrl(e.target.value)}
                      placeholder="https://g.page/r/your-business/review"
                      className="w-full pl-9 pr-3 py-2 rounded-lg font-mono text-xs text-slate-900 bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#2563EB] focus:outline-none transition-all"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleTestLink}
                    className="px-3.5 py-2 rounded-lg bg-slate-100 border border-slate-300 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <span>Test Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Section 2: Client Business Profile */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <span className="flex items-center justify-center w-7 h-7 rounded-md bg-[#2563EB] text-white text-xs font-bold">
                  2
                </span>
                <div>
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    Client Business Profile
                  </h2>
                  <p className="text-xs text-slate-500">
                    Stored in Supabase for quick search and client tracking
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="business-name"
                    className="block text-xs font-semibold text-slate-800"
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
                    className="w-full px-3 py-2 rounded-lg text-sm text-slate-900 bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#2563EB] focus:outline-none transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="client-phone"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Client Phone / Notes
                  </label>
                  <input
                    id="client-phone"
                    type="text"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+1 555-0192 • Counter Standee"
                    className="w-full px-3 py-2 rounded-lg text-sm text-slate-900 bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#2563EB] focus:outline-none transition-all"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Custom QR & Print Appearance */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <span className="flex items-center justify-center w-7 h-7 rounded-md bg-[#2563EB] text-white text-xs font-bold">
                  3
                </span>
                <div>
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    Custom QR &amp; Print Appearance
                  </h2>
                  <p className="text-xs text-slate-500">
                    High-contrast styling for PVC card &amp; table standee
                    printing
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-800">
                    Upload Business Logo (Centered Badge)
                  </label>
                  <div className="inline-flex rounded-lg bg-slate-100 border border-slate-200 p-0.5">
                    {(["rounded", "circle"] as const).map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() => setLogoBadgeShape(shape)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize transition-all ${
                          logoBadgeShape === shape
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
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

              {/* Dot & Corner Eye Styles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    QR Dot Style
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {QR_DOT_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setDotStyle(style.id)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                          dotStyle === style.id
                            ? "bg-white border-2 border-[#2563EB] text-slate-900 shadow-xs"
                            : "bg-slate-50 border border-slate-200 text-slate-600 hover:border-slate-400"
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Corner Eye Style
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {QR_CORNER_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setCornerStyle(style.id)}
                        className={`px-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                          cornerStyle === style.id
                            ? "bg-white border-2 border-[#2563EB] text-slate-900 shadow-xs"
                            : "bg-slate-50 border border-slate-200 text-slate-600 hover:border-slate-400"
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* QR Dot Color Swatches, Gradient & Hex Picker */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-800">
                    QR Dot Color
                  </label>
                  <div className="inline-flex rounded-lg bg-slate-100 border border-slate-200 p-0.5">
                    {(["solid", "gradient"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setColorMode(mode)}
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold capitalize transition-all ${
                          colorMode === mode
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {colorMode === "solid" ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    {QR_COLOR_SWATCHES.map((swatch) => {
                      const selected =
                        qrColor.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => handleColorSelect(swatch.hex)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg bg-white text-xs font-semibold transition-all ${
                            selected
                              ? "border-2 border-[#2563EB] text-slate-900 shadow-xs"
                              : "border border-slate-200 text-slate-600 hover:border-slate-400"
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span>{swatch.name}</span>
                        </button>
                      );
                    })}

                    <div className="flex items-center gap-2 ml-auto">
                      <input
                        type="color"
                        aria-label="Pick custom QR color"
                        value={isValidHexColor(qrColor) ? qrColor : "#0F172A"}
                        onChange={(e) => handleColorSelect(e.target.value)}
                        className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer bg-white p-0.5"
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
                        className="w-24 px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono text-xs text-slate-900 uppercase font-bold text-center focus:bg-white focus:border-[#2563EB] focus:outline-none"
                      />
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
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg bg-white text-xs font-semibold transition-all ${
                              selected
                                ? "border-2 border-[#2563EB] text-slate-900 shadow-xs"
                                : "border border-slate-200 text-slate-600 hover:border-slate-400"
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full"
                              style={{
                                background: `linear-gradient(135deg, ${preset.start}, ${preset.end})`,
                              }}
                            />
                            <span>{preset.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-600">
                          Start
                        </span>
                        <input
                          type="color"
                          aria-label="Gradient start color"
                          value={isValidHexColor(qrColor) ? qrColor : "#0F172A"}
                          onChange={(e) => handleColorSelect(e.target.value)}
                          className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer bg-white p-0.5"
                        />
                        <input
                          type="text"
                          maxLength={7}
                          value={hexInput}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setHexInput(val);
                            if (isValidHexColor(val)) setQrColor(val);
                          }}
                          className="w-22 px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-300 font-mono text-xs text-slate-900 uppercase font-bold text-center"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-600">
                          End
                        </span>
                        <input
                          type="color"
                          aria-label="Gradient end color"
                          value={
                            isValidHexColor(gradientColor)
                              ? gradientColor
                              : "#2563EB"
                          }
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setGradientColor(val);
                            setGradientHexInput(val);
                          }}
                          className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer bg-white p-0.5"
                        />
                        <input
                          type="text"
                          maxLength={7}
                          value={gradientHexInput}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setGradientHexInput(val);
                            if (isValidHexColor(val)) setGradientColor(val);
                          }}
                          className="w-22 px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-300 font-mono text-xs text-slate-900 uppercase font-bold text-center"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Label Text */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bottom-label"
                  className="block text-xs font-semibold text-slate-800"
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
                  className="w-full px-3 py-2 rounded-lg text-sm text-slate-900 bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#2563EB] focus:outline-none transition-all"
                />
              </div>
            </section>

            {/* Form Bottom Action Bar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handlePreviewQr}
                className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <QrCode className="w-4 h-4 text-[#2563EB]" />
                <span>Generate QR Preview</span>
              </button>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownloadPng}
                  className="w-full sm:w-auto justify-center px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  {downloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-slate-600" />
                  )}
                  <span>Download PNG</span>
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition-all"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Card...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save Card &amp; Generate Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* RIGHT COLUMN: Sticky Live Print-Ready Preview */}
          <div
            id="qr-preview-panel"
            className="col-span-12 lg:col-span-5 lg:sticky lg:top-20 space-y-4 min-w-0"
          >
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading text-base font-bold text-slate-900">
                      Live Print-Ready QR Preview
                    </h3>
                    <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                  </div>
                  <p className="text-xs text-slate-500">
                    High (H) error correction • 1000×1200px PNG export
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded border border-amber-200 bg-amber-50 font-mono text-[10px] text-amber-800 font-semibold">
                  Save to Activate
                </span>
              </div>

              {/* QR Target Mode Switch */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setQrMode("dynamic")}
                    className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-all ${
                      qrMode === "dynamic"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Dynamic Redirect
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrMode("direct")}
                    className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-all ${
                      qrMode === "direct"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Direct Google Link
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  {qrMode === "direct"
                    ? normalizedDest
                      ? "QR opens your Google link directly (skips Vercel/redirect server; scan count won't track)."
                      : "Enter a Destination Google Review URL above to encode it directly."
                    : "QR opens your domain /slug and redirects to your Google link (disable Vercel Deployment Protection for public scans)."}
                </p>
              </div>

              {/* Physical Card Mockup Frame */}
              <div className="relative w-full max-w-[350px] mx-auto rounded-2xl bg-white border border-slate-300/90 p-6 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.12)] flex flex-col items-center text-center gap-4">
                <div className="w-full flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 rounded bg-[#2563EB] flex items-center justify-center text-white">
                      <Nfc className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-heading text-xs font-bold text-slate-900">
                      TapReview
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 font-mono text-[10px] text-slate-600 font-semibold">
                    NFC + QR
                  </span>
                </div>

                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Tap phone here or scan QR
                </p>

                <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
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
                  <h4 className="font-heading text-sm font-bold text-slate-900 truncate">
                    {effectiveLabel}
                  </h4>
                  <div className="flex items-center justify-center gap-1 text-amber-500">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-3.5 h-3.5 fill-amber-400 text-amber-500"
                      />
                    ))}
                    <span className="text-[11px] font-medium text-slate-600 ml-1">
                      Google Reviews
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-slate-500 truncate pt-0.5">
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
                  className="w-full py-3 px-5 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-all"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Card &amp; Link...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save Card &amp; Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownloadPng}
                  className="w-full py-2.5 px-4 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  {downloading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Rendering 1000×1200px PNG...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 text-slate-600" />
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
