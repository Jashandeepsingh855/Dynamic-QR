import { redirect } from "next/navigation";
import { getAuthenticatedServerContext } from "@/lib/supabase/server";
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
  const auth = await getAuthenticatedServerContext();
  if (!auth) {
    redirect("/login");
  }

  const { category } = await searchParams;
  const initialCategory =
    category && VALID_CATEGORIES.has(category as PrimaryServiceFilter)
      ? (category as PrimaryServiceFilter)
      : undefined;

  return (
    <BillsListClient
      userId={auth.userId}
      userEmail={auth.userEmail}
      mode="tracker"
      initialCategory={initialCategory}
    />
  );
}
