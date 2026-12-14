import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { workspace } from "@/lib/supabase";
import { Dashboard } from "@/components/dashboard";
import { ProjectsIndex, Teams } from "@/components/teams";
import { ProjectPage, IssuePage } from "@/components/projects";
import { Assignments } from "@/components/assignments";
import {
  Members,
  Notifications,
  ProfileSettings,
  WorkspaceSettings,
} from "@/components/settings";
import { PageHead, Panel, Empty } from "@/components/presentation";
import { Button } from "@/components/ui/button";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ path }, query, ctx] = await Promise.all([
    params,
    searchParams,
    workspace(),
  ]);
  const [section, id, tab, ...rest] = path;
  const param = (key: string) =>
    typeof query[key] === "string" ? query[key] : undefined;
  if (rest.length) notFound();
  if (!ctx)
    return (
      <>
        <PageHead title="Connect your workspace" />
        <Panel>
          <Empty
            title="Supabase setup required"
            detail="Add your Supabase environment variables to access this page."
            action={
              <Button asChild>
                <Link href="/login">Go to sign in</Link>
              </Button>
            }
          />
        </Panel>
      </>
    );
  if (section === "mentor") {
    if (!ctx.mentor || tab) notFound();
    if (!id || id === "analytics")
      return <Dashboard ctx={ctx} mode={id ?? "mentor"} />;
    if (id === "teams") return <Teams ctx={ctx} management />;
    if (id === "assignments") return <Assignments ctx={ctx} management />;
    if (id === "members") {
      const member = param("member");
      if (!member) return <Members ctx={ctx} />;
      if (!z.uuid().safeParse(member).success) notFound();
      const [membership, profile, team] = await Promise.all([
        ctx.client
          .from("workspace_members")
          .select("email")
          .eq("workspace_id", ctx.id)
          .eq("user_id", member)
          .maybeSingle(),
        ctx.client
          .from("profiles")
          .select("full_name")
          .eq("id", member)
          .maybeSingle(),
        ctx.client
          .from("team_members")
          .select("team_id")
          .eq("workspace_id", ctx.id)
          .eq("user_id", member)
          .maybeSingle(),
      ]);
      if (!membership.data) notFound();
      return (
        <Dashboard
          ctx={ctx}
          mode="tasks"
          query={query}
          student={{
            id: member,
            name: profile.data?.full_name || membership.data.email,
            teamId: team.data?.team_id,
          }}
        />
      );
    }
    if (id === "settings") return <WorkspaceSettings ctx={ctx} />;
    notFound();
  }
  if (id && !z.uuid().safeParse(id).success) notFound();
  if (tab && section !== "projects") notFound();
  if (section === "my-tasks" && !id) {
    if (ctx.mentor) redirect("/mentor");
    return <Dashboard ctx={ctx} mode="tasks" query={query} />;
  }
  if (section === "my-team" && !id) {
    if (ctx.mentor) redirect("/mentor/teams");
    return <Teams ctx={ctx} mine />;
  }
  if (section === "teams") {
    if (!id && ctx.mentor) redirect("/mentor/teams");
    return <Teams ctx={ctx} id={id} />;
  }
  if (section === "projects")
    return id ? (
      <ProjectPage
        ctx={ctx}
        id={id}
        tab={tab}
        filter={param("type")}
        notice={param("github")}
      />
    ) : (
      <ProjectsIndex ctx={ctx} />
    );
  if (section === "issues" && id) return <IssuePage ctx={ctx} id={id} />;
  if (section === "assignments") {
    if (!id && ctx.mentor) redirect("/mentor/assignments");
    return <Assignments ctx={ctx} id={id} filter={param("status")} />;
  }
  if (section === "notifications" && !id) return <Notifications ctx={ctx} />;
  if (section === "profile" && !id)
    return <ProfileSettings ctx={ctx} notice={param("github")} />;
  notFound();
}
