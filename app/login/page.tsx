import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  const configured = isSupabaseServerConfigured();
  return <LoginForm isConfigured={configured} />;
}
