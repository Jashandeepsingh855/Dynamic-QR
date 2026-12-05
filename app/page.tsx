import { redirect } from "next/navigation";
import { getAuthenticatedServerContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const auth = await getAuthenticatedServerContext();
  redirect(auth ? "/dashboard" : "/login");
}
