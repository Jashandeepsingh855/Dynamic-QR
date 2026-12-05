import { redirect } from "next/navigation";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { BillsListClient } from "@/components/BillsListClient";
import type { PrimaryServiceFilter } from "@/lib/billing";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<PrimaryServiceFilter>([
  "video_editing",
  "web_menu",
  "qr_nfc",
  "branding",
  "mixed",
  "other",
]);

export default async function TrackerPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  if (!isSupabaseServerConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims?.sub) {
    redirect("/login");
  }

  const { category } = await searchParams;
  const initialCategory =
    category && VALID_CATEGORIES.has(category as PrimaryServiceFilter)
      ? (category as PrimaryServiceFilter)
      : undefined;

  return (
    <BillsListClient
      userId={claims.sub}
      userEmail={
        typeof claims.email === "string"
          ? claims.email
          : "reseller@tapreview.app"
      }
      mode="tracker"
      initialCategory={initialCategory}
    />
  );
}
