import Link from "next/link";
import { GitBranch, GitPullRequest } from "lucide-react";
import { rows, type Context } from "@/lib/supabase";
import { githubConfig, githubAppConfig } from "@/lib/github";
import { displayDate } from "@/lib/domain";
import { Badge, Empty, Panel, Table } from "./presentation";
import { Button } from "./ui/button";
import { Field } from "./forms";

type Repo = {
  id: number;
  full_name: string;
  html_url: string;
  active: boolean;
};
type Event = {
  repository_id: number;
  kind: string;
  external_id: string;
  issue_id: string | null;
  actor_login: string | null;
  title: string;
  url: string;
  state: string | null;
  occurred_at: string;
};
export function githubData(ctx: Context, id: string) {
  return Promise.all([
    rows<Repo>(
      ctx.client
        .from("github_repositories")
        .select("id,full_name,html_url,active")
        .eq("project_id", id),
    ),
    rows<Event>(
      ctx.client
        .from("github_activity")
        .select("*,github_repositories!inner(project_id)")
        .eq("github_repositories.project_id", id)
        .order("occurred_at", { ascending: false })
        .limit(200),
    ),
  ]);
}

export function GitHubProject({
  data: [repos, events],
  id,
  manage,
  notice,
}: {
  data: [Repo[], Event[]];
  id: string;
  manage: boolean;
  notice?: string;
}) {
  const config = githubConfig();
  const appConfig = githubAppConfig();
  return (
    <>
      <Panel
        title="Connected repositories"
        description="Connected repositories from the JEERA GitHub App."
      >
        {notice && (
          <p
            className={
              "padded " +
              (notice === "connected" ? "success-text" : "error-text")
            }
            role="status"
          >
            {notice === "connected"
              ? "Repository linked."
              : "GitHub connection failed. Check installation and repository admin access."}
          </p>
        )}
        {repos.length ? (
          repos.map((r) => (
            <div className="list-line" key={r.id}>
              <a href={r.html_url} target="_blank" rel="noreferrer">
                {r.full_name}
              </a>
              <Badge tone={r.active ? "green" : "amber"}>
                {r.active ? "Connected" : "Unavailable"}
              </Badge>
            </div>
          ))
        ) : (
          <Empty title="No repositories linked" icon={GitBranch} />
        )}
        {manage && (
          <div className="padded form-stack">
            {config ? (
              <>
                <Button asChild variant="outline">
                  <a
                    href={
                      "https://github.com/apps/" +
                      config.slug +
                      "/installations/new"
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <GitBranch size={16} /> Install GitHub App
                  </a>
                </Button>
                <form action="/api/github/start" className="form-stack">
                  <input type="hidden" name="project" value={id} />
                  <Field
                    label="Repository"
                    name="repo"
                    placeholder="owner/repository"
                    required
                  />
                  <Button>Authorize and link repository</Button>
                </form>
              </>
            ) : (
              <p className="muted">
                {appConfig
                  ? "GitHub OAuth credentials are missing. Add GITHUB_APP_CLIENT_ID and GITHUB_APP_CLIENT_SECRET to link repositories."
                  : "GitHub App installation credentials are incomplete. Add GITHUB_APP_SLUG and a valid PEM private key in GITHUB_APP_PRIVATE_KEY."}
              </p>
            )}
          </div>
        )}
      </Panel>
      <div className="dashboard-grid">
        {[
          [
            "Open pull requests",
            events.filter(
              (e) => e.kind === "pull_request" && e.state === "Open",
            ).length,
          ],
          [
            "Merged pull requests",
            events.filter(
              (e) => e.kind === "pull_request" && e.state === "Merged",
            ).length,
          ],
          [
            "Contributors",
            new Set(events.map((e) => e.actor_login).filter(Boolean)).size,
          ],
          ["Issues tracked", events.filter((e) => e.kind === "issue").length],
          [
            "Commit statuses",
            events.filter((e) => e.kind === "commit_status").length,
          ],
          ["Review events", events.filter((e) => e.kind === "review").length],
          [
            "Merge queue events",
            events.filter((e) => e.kind === "merge_queue").length,
          ],
        ].map(([label, value]) => (
          <Panel title={String(label)} key={label}>
            <div className="padded">
              <strong>{value}</strong>
            </div>
          </Panel>
        ))}
      </div>
      <Panel
        title="Development activity"
        description="Recent commits, pull requests, and reviews received from GitHub."
      >
        {events.length ? (
          <Table
            headers={["Activity", "Contributor", "Status", "Issue", "Date"]}
          >
            {events.map((e) => (
              <tr key={e.repository_id + e.kind + e.external_id}>
                <td>
                  <a href={e.url} target="_blank" rel="noreferrer">
                    <small>{e.kind.replaceAll("_", " ")}</small>
                    {e.title}
                  </a>
                </td>
                <td>{e.actor_login || "—"}</td>
                <td>{e.state || "—"}</td>
                <td>
                  {e.issue_id ? (
                    <Link href={"/issues/" + e.issue_id}>View issue</Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{displayDate(e.occurred_at)}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty title="No development events yet" icon={GitPullRequest} />
        )}
      </Panel>
    </>
  );
}
