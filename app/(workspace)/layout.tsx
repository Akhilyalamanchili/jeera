import { Shell } from "@/components/shell";
import { rows, workspace } from "@/lib/supabase";
import type { Project } from "@/lib/types";

export const fetchCache = "force-no-store";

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
  let teams: { id: string; name: string }[] = [];
  const leadTeams = new Set<string>();
  if (ctx) {
    const memberships = await rows<{
      team_id: string;
      role: string;
      teams: { name: string } | null;
    }>(
      ctx.client
        .from("team_members")
        .select("team_id,role,teams(name)")
        .eq("workspace_id", ctx.id)
        .eq("user_id", ctx.user.id),
    );
    teams = memberships.map((row) => ({
      id: row.team_id,
      name: row.teams?.name ?? "Team",
    }));
    for (const row of memberships)
      if (row.role === "lead") leadTeams.add(row.team_id);
  }
  const accessibleProjects = data?.[1] ?? [];
  const projects = (
    ctx?.mentor
      ? accessibleProjects.filter(
          (project) =>
            (project.team_id === null && project.lead_id === ctx.user.id) ||
            (project.team_id !== null && leadTeams.has(project.team_id)),
        )
      : accessibleProjects
  ).map((project) => ({
    ...project,
    canManage: ctx
      ? ctx.mentor ||
        (project.team_id
          ? leadTeams.has(project.team_id)
          : project.lead_id === ctx.user.id)
      : false,
  }));
  return (
    <Shell
      name={
        ctx?.profile?.full_name || ctx?.profile?.username || "Workspace member"
      }
      mentor={ctx?.mentor ?? false}
      workspaceName={ctx?.settings.name || "Personal Workspace"}
      ready={Boolean(ctx)}
      unread={data?.[0].count ?? 0}
      projects={projects}
      teams={teams}
      scope={ctx ? ctx.id + ":" + ctx.user.id : "guest"}
    >
      {children}
    </Shell>
  );
}
