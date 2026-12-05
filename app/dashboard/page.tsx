import { redirect } from "next/navigation";
import { getAuthenticatedServerContext } from "@/lib/supabase/server";
import { Card } from "@/lib/types";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const auth = await getAuthenticatedServerContext();
  if (!auth) {
    redirect("/login");
  }

  let initialCards: Card[] = [];
  let initialLoadError: string | undefined;

  try {
    const { data: cards, error } = await auth.supabase
      .from("cards")
      .select("*")
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[dashboard] Failed to load cards:", error.message);
      initialLoadError =
        "Could not load saved standees from Supabase. Check that supabase-setup.sql and supabase-subscription-migration.sql have been run.";
    } else if (Array.isArray(cards)) {
      initialCards = cards as Card[];
    }
  } catch (err) {
    console.error("[dashboard] Unexpected cards query error:", err);
    initialLoadError =
      "Temporary connection issue loading standees from Supabase.";
  }

  return (
    <DashboardClient
      initialCards={initialCards}
      initialLoadError={initialLoadError}
      userId={auth.userId}
      userEmail={auth.userEmail}
    />
  );
}
