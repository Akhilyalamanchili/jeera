import { AuthPage } from "@/components/auth-page";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <AuthPage mode="login" error={Boolean((await searchParams).error)} />;
}
