"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Loader2,
  QrCode,
  Save,
  Wallet,
} from "lucide-react";
import {
  EMPTY_BILLING_PROFILE,
  buildUpiPaymentUri,
  type BillingProfile,
} from "@/lib/billing";
import { loadBillingProfile, saveBillingProfile } from "@/lib/billing-store";
import { AppShell } from "./AppShell";
import { LogoUploader } from "./LogoUploader";
import { QrCodePreview } from "./QrCodePreview";
import { useToast } from "./ToastProvider";

interface PaymentSettingsClientProps {
  userId: string;
  userEmail: string;
}

const ACCENT_PRESETS = ["#D4F408", "#2563EB", "#10B981", "#F59E0B"] as const;

export function PaymentSettingsClient({
  userId,
  userEmail,
}: PaymentSettingsClientProps) {
  const { showToast } = useToast();
  const [profile, setProfile] = useState<BillingProfile>(EMPTY_BILLING_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("supabase");

  useEffect(() => {
    let active = true;
    void (async () => {
      const res = await loadBillingProfile(userId);
      if (!active) return;
      setProfile(res.profile);
      setStorageMode(res.source);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  const sampleUpiUri = buildUpiPaymentUri({
    upiId: profile.upi_id,
    payeeName: profile.brand_name,
    amount: 500,
    invoiceNumber: "SAMPLE-500",
  });

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (profile.upi_id.trim() && !profile.upi_id.includes("@")) {
      showToast("Enter a valid UPI ID (e.g. yourname@okaxis).", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await saveBillingProfile(userId, profile);
      setProfile(res.profile);
      setStorageMode(res.source);
      showToast(
        res.source === "supabase"
          ? "Saved default UPI & brand settings to cloud."
          : "Saved default UPI & brand settings locally."
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save settings.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell userEmail={userEmail}>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700 font-mono text-[10px] font-semibold uppercase tracking-wide">
                Global Billing Setup
              </span>
              <span className="text-slate-500 text-xs flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Applies Automatically Everywhere
              </span>
            </div>
            <h1 className="font-heading text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight">
              Default UPI &amp; Brand Settings
            </h1>
            <p className="text-sm text-slate-500 max-w-2xl">
              Save your UPI ID, bank account, and studio branding once. All UPI
              payment QRs, WhatsApp payment reminders, and 3-page PDF invoices
              will automatically use these details.
            </p>
          </div>

          <Link
            href="/tracker"
            className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold shrink-0"
          >
            Back to Job Tracker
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
              in your Supabase SQL Editor to sync your default UPI ID to the
              cloud.
            </span>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading settings...</span>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
            {/* Highlighted Default UPI Card */}
            <section className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-8 space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-heading text-base font-bold text-slate-900">
                      Default UPI Payment Receiver
                    </h2>
                    <p className="text-xs text-slate-500">
                      Used automatically for every UPI QR code and WhatsApp pay
                      reminder
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      Default UPI ID *
                    </label>
                    <input
                      type="text"
                      value={profile.upi_id}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, upi_id: e.target.value }))
                      }
                      placeholder="yourname@okaxis"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#2563EB] focus:outline-none font-mono text-xs text-slate-900"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      Payee / Brand Name
                    </label>
                    <input
                      type="text"
                      value={profile.brand_name}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, brand_name: e.target.value }))
                      }
                      placeholder="e.g. Studio North"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs text-slate-900"
                    />
                  </div>
                </div>

                {sampleUpiUri ? (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>
                      Active for all jobs: <strong>{profile.upi_id}</strong>
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-amber-700">
                    Enter your UPI ID above (must contain <code className="font-mono">@</code>) and save so all payment QRs generate automatically.
                  </p>
                )}
              </div>

              <div className="lg:col-span-4 flex flex-col items-center justify-center p-4 rounded-xl bg-slate-50 border border-slate-200 text-center gap-2">
                {sampleUpiUri ? (
                  <>
                    <div className="p-2 bg-white rounded-lg border border-slate-200">
                      <QrCodePreview
                        url={sampleUpiUri}
                        color="#0F172A"
                        dotStyle="square"
                        cornerStyle="square"
                        size={128}
                        showLogo={false}
                      />
                    </div>
                    <p className="font-mono text-[11px] font-semibold text-slate-700">
                      Live Test QR (₹500)
                    </p>
                  </>
                ) : (
                  <div className="py-6 space-y-2 text-slate-400">
                    <QrCode className="w-10 h-10 mx-auto" />
                    <p className="text-xs">
                      Live UPI QR preview appears once you enter a UPI ID
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Bank & Brand Details */}
            <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    Bank Details, Logo &amp; Invoice Defaults
                  </h2>
                  <p className="text-xs text-slate-500">
                    Shown automatically on generated invoices and PDFs
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={profile.bank_name}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, bank_name: e.target.value }))
                    }
                    placeholder="e.g. HDFC Bank"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={profile.account_number}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, account_number: e.target.value }))
                    }
                    placeholder="1234 5678 9012"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    value={profile.ifsc}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, ifsc: e.target.value.toUpperCase() }))
                    }
                    placeholder="HDFC0001234"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={profile.contact_email}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, contact_email: e.target.value }))
                    }
                    placeholder="hello@yourbrand.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={profile.phone}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="+91 98765 00000"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Website
                  </label>
                  <input
                    type="text"
                    value={profile.website}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, website: e.target.value }))
                    }
                    placeholder="www.yourbrand.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Tagline
                  </label>
                  <input
                    type="text"
                    value={profile.tagline}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, tagline: e.target.value }))
                    }
                    placeholder="CREATIVE AGENCY"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-800">
                    Invoice Accent Color
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    {ACCENT_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setProfile((p) => ({ ...p, accent_color: hex }))}
                        aria-label={`Accent color ${hex}`}
                        className={`w-7 h-7 rounded-md border-2 ${
                          profile.accent_color === hex
                            ? "border-slate-900 scale-105"
                            : "border-slate-200"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={profile.accent_color || "#D4F408"}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, accent_color: e.target.value }))
                      }
                      className="w-8 h-7 rounded border border-slate-300 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Studio Logo
                  </label>
                  <LogoUploader
                    userId={userId}
                    value={profile.logo_url}
                    onChange={(url) =>
                      setProfile((p) => ({ ...p, logo_url: url }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Default Terms &amp; Conditions (One per line)
                  </label>
                  <textarea
                    rows={4}
                    value={profile.default_terms.join("\n")}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        default_terms: e.target.value.split("\n"),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-xs"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{saving ? "Saving Settings..." : "Save Default Settings"}</span>
                </button>
              </div>
            </section>
          </form>
        )}
      </div>
    </AppShell>
  );
}
