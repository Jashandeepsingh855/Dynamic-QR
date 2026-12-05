import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const configured = isSupabaseServerConfigured();
  return <LoginForm isConfigured={configured} />;
}
