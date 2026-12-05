import { redirect } from "next/navigation";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { generateInvoiceNumber } from "@/lib/billing";
import { InvoiceStudioClient } from "@/components/InvoiceStudioClient";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; view?: string }>;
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

  const { id, view } = await searchParams;
  const initialInvoiceNumber = generateInvoiceNumber();

  return (
    <InvoiceStudioClient
      userId={claims.sub}
      userEmail={
        typeof claims.email === "string"
          ? claims.email
          : "reseller@tapreview.app"
      }
      editId={id}
      initialViewMode={view === "invoice" ? "invoice" : "edit"}
      initialInvoiceNumber={initialInvoiceNumber}
    />
  );
}
