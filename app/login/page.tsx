import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth-page";
import { session } from "@/lib/supabase";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; portal?: string }>;
}) {
  if (await session()) redirect("/dashboard");
  const query = await searchParams;
  return (
    <AuthPage
      mode="login"
      error={query.error}
      portal={query.portal === "mentor" ? "mentor" : undefined}
    />
  );
}
