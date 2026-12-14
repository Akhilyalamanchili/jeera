import { AuthPage } from "@/components/auth-page";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <AuthPage
      mode={
        (await searchParams).mode === "update" ? "update-password" : "reset"
      }
    />
  );
}
