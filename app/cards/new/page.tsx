import { redirect } from "next/navigation";
import { getAuthenticatedServerContext } from "@/lib/supabase/server";
import { CardCreatorClient } from "@/components/CardCreatorClient";

export const dynamic = "force-dynamic";

export default async function NewCardPage() {
  const auth = await getAuthenticatedServerContext();
  if (!auth) {
    redirect("/login");
  }

  return <CardCreatorClient userId={auth.userId} userEmail={auth.userEmail} />;
}
