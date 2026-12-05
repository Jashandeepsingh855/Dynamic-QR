import { redirect } from "next/navigation";
import { getAuthenticatedServerContext } from "@/lib/supabase/server";
import { PaymentSettingsClient } from "@/components/PaymentSettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const auth = await getAuthenticatedServerContext();
  if (!auth) {
    redirect("/login");
  }

  return (
    <PaymentSettingsClient userId={auth.userId} userEmail={auth.userEmail} />
  );
}
