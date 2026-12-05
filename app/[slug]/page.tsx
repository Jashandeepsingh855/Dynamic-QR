import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  CalendarClock,
  ClockAlert,
  Mail,
  Nfc,
  PauseCircle,
  ShieldAlert,
} from "lucide-react";
import {
  formatShortSubscriptionDate,
  formatSubscriptionRange,
  getStandeeEffectiveStatus,
  isSafeHttpUrl,
} from "@/lib/cards";
import {
  parseAllInOneHubPayload,
  parseDynamicContactPayload,
} from "@/lib/qr-modes";
import { PublicAllInOneHub } from "@/components/PublicAllInOneHub";
import { PublicContactCard } from "@/components/PublicContactCard";

export const dynamic = "force-dynamic";

interface ResolvedSlugCard {
  destination_url: string;
  is_active: boolean;
  business_name?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

function getPublicSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  return createSupabaseClient(url, key, { auth: { persistSession: false } });
}

function trackCardScan(slug: string) {
  after(async () => {
    try {
      const bgSupabase = getPublicSupabase();
      if (bgSupabase) {
        await bgSupabase.rpc("increment_card_scan", { card_slug: slug });
      }
    } catch {
      // Ignore non-fatal scan counter errors
    }
  });
}

export default async function DynamicSlugRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = getPublicSupabase();

  let card: ResolvedSlugCard | null = null;

  if (supabase) {
    const { data: resolved, error: rpcError } = await supabase.rpc(
      "resolve_card_destination",
      { card_slug: slug }
    );

    if (!rpcError && Array.isArray(resolved) && resolved.length > 0) {
      card = resolved[0] as ResolvedSlugCard;
    } else if (rpcError?.code === "PGRST202") {
      // Fallback only before updated supabase-subscription-migration.sql RPC is applied
      const { data: legacyCard, error: legacyError } = await supabase
        .from("cards")
        .select("destination_url, is_active, business_name, start_date, end_date")
        .eq("slug", slug)
        .maybeSingle();
      if (!legacyError && legacyCard) {
        card = legacyCard as ResolvedSlugCard;
      } else {
        const { data: minimalCard } = await supabase
          .from("cards")
          .select("destination_url, is_active, business_name")
          .eq("slug", slug)
          .maybeSingle();
        card = minimalCard as ResolvedSlugCard | null;
      }
    }

    const effectiveStatus = card ? getStandeeEffectiveStatus(card) : null;

    if (card && effectiveStatus === "active") {
      const hub = parseAllInOneHubPayload(card.destination_url);
      if (hub) {
        trackCardScan(slug);
        return <PublicAllInOneHub hub={hub} slug={slug} />;
      }

      const contact = parseDynamicContactPayload(card.destination_url);
      if (contact) {
        trackCardScan(slug);
        return <PublicContactCard contact={contact} slug={slug} />;
      }

      if (isSafeHttpUrl(card.destination_url)) {
        trackCardScan(slug);
        redirect(card.destination_url);
      }
    }
  }

  const effectiveStatus = card ? getStandeeEffectiveStatus(card) : null;
  const isExpired = effectiveStatus === "expired";
  const isScheduled = effectiveStatus === "scheduled";
  const isPaused = Boolean(card) && !isExpired && !isScheduled;

  const badgeLabel = isExpired
    ? "Plan Expired"
    : isScheduled
    ? "Plan Scheduled"
    : isPaused
    ? "Link Paused"
    : "Link Inactive";

  const businessLabel = card?.business_name?.trim() || "TapReview Standee";
  const formattedEnd = formatShortSubscriptionDate(card?.end_date);
  const formattedStart = formatShortSubscriptionDate(card?.start_date);
  const hasScheduleDates = Boolean(card?.start_date || card?.end_date);

  const descriptionText = isExpired
    ? `The subscription plan for ${businessLabel}${
        formattedEnd ? ` ended on ${formattedEnd}` : " has expired"
      }. Contact support to renew and restore instant QR & NFC routing.`
    : isScheduled
    ? `This standee for ${businessLabel} is scheduled to go live${
        formattedStart ? ` on ${formattedStart}` : ""
      }. Contact support if you need early activation.`
    : isPaused
    ? `The QR & NFC link for ${businessLabel} is currently paused. Contact support to reactivate routing without reprinting.`
    : `This TapReview QR or NFC link is inactive or has not been assigned to an active destination yet.`;

  const StatusIcon = isExpired
    ? ClockAlert
    : isScheduled
    ? CalendarClock
    : isPaused
    ? PauseCircle
    : ShieldAlert;

  const emailSubject = isExpired
    ? `Renew TapReview Plan: ${businessLabel} (/${slug})`
    : `Activate TapReview Standee: ${businessLabel} (/${slug})`;

  return (
    <main className="min-h-screen bg-[#111214] text-[#F4F5F4] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#1B1C1F] rounded-[32px] border border-white/10 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.75)] p-3">
        <div className="bg-[#16171A] rounded-[26px] border border-white/8 p-7 text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#25262A] border border-white/10 flex items-center justify-center text-[#F5E0C0]">
            <Nfc className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                isExpired
                  ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                  : isScheduled
                  ? "bg-[#D6E2FA]/15 text-[#D6E2FA] border-[#D6E2FA]/30"
                  : "bg-[#F5E0C0]/15 text-[#F5E0C0] border-[#F5E0C0]/30"
              }`}
            >
              <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{badgeLabel}</span>
            </span>

            <h1 className="font-heading text-2xl font-bold text-white tracking-tight">
              {businessLabel}
            </h1>

            <p className="text-sm text-[#A1A4A2] leading-relaxed">
              {descriptionText}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
            <code className="font-mono text-xs bg-white/5 px-3 py-1 rounded-full border border-white/10 text-[#F4F5F4]">
              /{slug}
            </code>
            {hasScheduleDates && (
              <span className="font-mono text-[11px] bg-white/5 px-3 py-1 rounded-full border border-white/10 text-[#A1A4A2]">
                {formatSubscriptionRange(card?.start_date, card?.end_date)}
              </span>
            )}
          </div>

          <a
            href={`mailto:support@tapreview.app?subject=${encodeURIComponent(
              emailSubject
            )}`}
            className="tr-btn-press inline-flex w-full min-h-[44px] items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#F5E0C0] hover:bg-[#ECD0A6] text-[#151617] text-sm font-semibold"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>{isExpired ? "Contact Support to Renew" : "Contact Reseller Support"}</span>
          </a>

          <p className="text-[11px] text-[#6A6D6B]">
            Powered by TapReview · Dynamic QR &amp; NFC Routing
          </p>
        </div>
      </div>
    </main>
  );
}
