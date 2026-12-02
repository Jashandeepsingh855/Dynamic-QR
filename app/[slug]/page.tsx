import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Nfc, Mail, ShieldAlert } from "lucide-react";
import { isSafeHttpUrl } from "@/lib/cards";

function getPublicSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createSupabaseClient(url, key, { auth: { persistSession: false } });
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

    if (card && card.is_active && isSafeHttpUrl(card.destination_url)) {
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

      redirect(card.destination_url);
    }
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xs p-8 text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-800">
          <Nfc className="w-7 h-7 text-[#2563EB]" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-mono text-[11px] font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            Card Pending Activation
          </span>
          <h1 className="font-heading text-xl font-bold text-slate-900">
            This TapReview Card is not active yet
          </h1>
          <p className="text-sm text-slate-500 leading-relaxed">
            The NFC tag or QR code for{" "}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-slate-700">
              /{slug}
            </code>{" "}
            is currently paused or has not been linked to a review destination.
          </p>
        </div>

        <a
          href={`mailto:support@tapreview.app?subject=${encodeURIComponent(
            `Activate TapReview Card: ${slug}`
          )}`}
          className="inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors shadow-xs"
        >
          <Mail className="w-4 h-4" />
          <span>Contact Reseller Support</span>
        </a>
      </div>
    </main>
  );
}
