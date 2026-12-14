import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth-page";
import { session } from "@/lib/supabase";
export default async function Page() {
  if (await session()) redirect("/dashboard");
  return <AuthPage mode="register" />;
}
