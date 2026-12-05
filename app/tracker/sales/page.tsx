import { redirect } from "next/navigation";
import { getAuthenticatedServerContext } from "@/lib/supabase/server";
import { BillsListClient } from "@/components/BillsListClient";

export const dynamic = "force-dynamic";

export default async function MonthlySalesPage() {
  const auth = await getAuthenticatedServerContext();
  if (!auth) {
    redirect("/login");
  }

  return (
    <BillsListClient
      userId={auth.userId}
      userEmail={auth.userEmail}
      mode="sales"
    />
  );
}
