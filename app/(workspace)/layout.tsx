import { Shell } from "@/components/shell";
import { rows, workspace } from "@/lib/supabase";
import type { Project } from "@/lib/types";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await workspace();
  const data = ctx
    ? await Promise.all([
        ctx.client
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", ctx.id)
          .eq("user_id", ctx.user.id)
          .is("read_at", null),
        rows<Project>(
          ctx.client
            .from("projects")
            .select("*")
            .eq("workspace_id", ctx.id)
            .order("name"),
        ),
      ])
    : null;
  return (
    <Shell
      name={
        ctx?.profile?.full_name || ctx?.profile?.username || "Super30 workspace"
      }
      mentor={ctx?.mentor ?? false}
      workspaceName={ctx?.settings.name || "Super30"}
      ready={Boolean(ctx)}
      unread={data?.[0].count ?? 0}
      projects={data?.[1] ?? []}
      userId={ctx?.user.id}
    >
      {children}
    </Shell>
  );
}
