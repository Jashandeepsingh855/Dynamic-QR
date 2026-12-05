import { redirect } from "next/navigation";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { Card } from "@/lib/types";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (!isSupabaseServerConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims?.sub) {
    redirect("/login");
  }

  const { data: cards } = await supabase
    .from("cards")
    .select("*")
    .eq("user_id", claims.sub)
    .order("created_at", { ascending: false });

  return (
    <DashboardClient
      initialCards={(cards as Card[]) ?? []}
      userId={claims.sub}
      userEmail={
        typeof claims.email === "string"
          ? claims.email
          : "reseller@tapreview.app"
      }
    />
  );
}
