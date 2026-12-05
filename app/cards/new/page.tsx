import { redirect } from "next/navigation";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { CardCreatorClient } from "@/components/CardCreatorClient";

export const dynamic = "force-dynamic";

export default async function NewCardPage() {
  if (!isSupabaseServerConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims?.sub) {
    redirect("/login");
  }

  return (
    <CardCreatorClient
      userId={claims.sub}
      userEmail={
        typeof claims.email === "string"
          ? claims.email
          : "reseller@tapreview.app"
      }
    />
  );
}
