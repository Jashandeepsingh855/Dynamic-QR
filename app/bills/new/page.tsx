import { redirect } from "next/navigation";
import { getAuthenticatedServerContext } from "@/lib/supabase/server";
import { generateInvoiceNumber } from "@/lib/billing";
import { InvoiceStudioClient } from "@/components/InvoiceStudioClient";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; view?: string }>;
}) {
  const auth = await getAuthenticatedServerContext();
  if (!auth) {
    redirect("/login");
  }

  const { id, view } = await searchParams;
  const initialInvoiceNumber = generateInvoiceNumber();

  return (
    <InvoiceStudioClient
      userId={auth.userId}
      userEmail={auth.userEmail}
      editId={id}
      initialViewMode={view === "invoice" ? "invoice" : "edit"}
      initialInvoiceNumber={initialInvoiceNumber}
    />
  );
}
