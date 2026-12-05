import { redirect } from "next/navigation";
import { getAuthenticatedServerContext } from "@/lib/supabase/server";
import { MenuStudioClient } from "@/components/MenuStudioClient";

export const dynamic = "force-dynamic";

export default async function MenusStudioPage() {
  const auth = await getAuthenticatedServerContext();
  if (!auth) {
    redirect("/login");
  }

  return <MenuStudioClient userId={auth.userId} userEmail={auth.userEmail} />;
}
