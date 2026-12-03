import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Nfc, Mail, ShieldAlert } from "lucide-react";
import { isSafeHttpUrl } from "@/lib/cards";
import {
  parseAllInOneHubPayload,
  parseDynamicContactPayload,
} from "@/lib/qr-modes";
import { PublicAllInOneHub } from "@/components/PublicAllInOneHub";
import { PublicContactCard } from "@/components/PublicContactCard";

function getPublicSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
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

  if (supabase) {
    let card: { destination_url: string; is_active: boolean } | null = null;
    const { data: resolved, error: rpcError } = await supabase.rpc(
      "resolve_card_destination",
      { card_slug: slug }
    );

    if (!rpcError && Array.isArray(resolved) && resolved.length > 0) {
      card = resolved[0] as { destination_url: string; is_active: boolean };
    } else if (rpcError?.code === "PGRST202") {
      // Fallback only before updated supabase-setup.sql RPC is applied
      const { data: legacyCard } = await supabase
        .from("cards")
        .select("destination_url, is_active")
        .eq("slug", slug)
        .maybeSingle();
      card = legacyCard as { destination_url: string; is_active: boolean } | null;
    }

    if (card && card.is_active) {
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

  return (
    <main className="min-h-screen bg-[#E4E6E5] text-[#151617] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#F4F5F4] rounded-[32px] border border-white/80 shadow-[0_28px_72px_-24px_rgba(21,22,23,0.2)] p-3">
        <div className="bg-white rounded-[26px] border border-[#E6E8E7] p-7 text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#212224] flex items-center justify-center text-[#F5E0C0]">
            <Nfc className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5E0C0] text-[#151617] text-[11px] font-bold">
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              Card Pending Activation
            </span>
            <h1 className="font-heading text-xl font-bold text-[#151617] tracking-tight">
              This TapReview standee is paused
            </h1>
            <p className="text-sm text-[#6A6D6B] leading-relaxed">
              The NFC tag or QR code for{" "}
              <code className="font-mono text-xs bg-[#F4F5F4] px-2 py-0.5 rounded-full border border-[#E6E8E7] text-[#151617]">
                /{slug}
              </code>{" "}
              is currently paused or has not been linked to a review destination.
            </p>
          </div>

          <a
            href={`mailto:support@tapreview.app?subject=${encodeURIComponent(
              `Activate TapReview Card: ${slug}`
            )}`}
            className="tr-btn-press inline-flex w-full items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#212224] hover:bg-[#151617] text-white text-sm font-semibold"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>Contact Reseller Support</span>
          </a>
        </div>
      </div>
    </main>
  );
}
