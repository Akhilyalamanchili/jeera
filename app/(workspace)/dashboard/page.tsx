import { redirect } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { workspace } from "@/lib/supabase";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [ctx, query] = await Promise.all([workspace(), searchParams]);
  if (ctx?.mentor) redirect("/mentor");
  return <Dashboard ctx={ctx} query={query} />;
}
