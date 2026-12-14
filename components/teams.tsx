import Link from "next/link";
import { notFound } from "next/navigation";
import { UsersRound, FolderKanban } from "lucide-react";
import { rows, type Context } from "@/lib/supabase";
import type {
  Activity,
  Member,
  Profile,
  Project,
  RequestRow,
  Team,
} from "@/lib/types";
import { ActionForm, Check, Dialog, Field, Select, TextArea } from "./forms";
import {
  Avatar,
  Badge,
  Empty,
  More,
  PageHead,
  Panel,
  Timeline,
} from "./presentation";
import { ProjectForm } from "./projects";
import { ProjectGrid } from "./project-grid";
import { Button } from "./ui/button";

function TeamFields({ team, max }: { team?: Team; max: number }) {
  return (
    <>
      <Field label="Team name" name="name" value={team?.name} required />
      <TextArea
        label="Description"
        name="description"
        value={team?.description}
      />
      <div className="form-grid">
        <Field
          label="Technical domains"
          name="tags"
          value={team?.tags.join(", ")}
          placeholder="Backend, AI"
        />
        <Field
          label="Required skills"
          name="skills"
          value={team?.skills.join(", ")}
          placeholder="TypeScript, SQL"
        />
        <Field
          label="Capacity"
          name="capacity"
          type="number"
          min={3}
          max={max}
          value={team?.capacity ?? Math.min(6, max)}
          required
        />
        <Field
          label="Logo URL"
          name="avatar_url"
          type="url"
          value={team?.avatar_url}
        />
      </div>
      <Check
        name="published"
        label="Show this team in discovery"
        checked={team?.published ?? true}
      />
    </>
  );
}
export async function Teams({
  ctx,
  id,
  mine,
  management,
}: {
  ctx: Context;
  id?: string;
  mine?: boolean;
  management?: boolean;
}) {
  const { client, user } = ctx;
  const [teams, members, profiles, requests, studentMembers] =
    await Promise.all([
      rows<Team>(
        client
          .from("teams")
          .select("*")
          .eq("workspace_id", ctx.id)
          .order("name"),
      ),
      rows<Member>(
        client.from("team_members").select("*").eq("workspace_id", ctx.id),
      ),
      rows<Profile>(client.from("profiles").select("*").order("full_name")),
      rows<RequestRow>(client.from("team_requests").select("*")),
      rows<{ user_id: string }>(
        client
          .from("workspace_members")
          .select("user_id")
          .eq("workspace_id", ctx.id)
          .eq("role", "student")
          .eq("active", true),
      ),
    ]);
  const own = members.find((m) => m.user_id === user.id);
  const selected = id ?? (mine ? own?.team_id : undefined);
  const studentIds = new Set(studentMembers.map((s) => s.user_id));
  const create = !own && !ctx.mentor && (
    <Dialog title="Create a team" trigger="Create team">
      <ActionForm operation="team.create" label="Create team">
        <TeamFields max={ctx.settings.max_team_size} />
      </ActionForm>
    </Dialog>
  );
  if (!selected) {
    const invitations = requests.filter(
      (r) =>
        r.kind === "invitation" &&
        r.user_id === user.id &&
        r.status === "pending",
    );
    return (
      <>
        <PageHead
          title={
            mine ? "My team" : management ? "Team management" : "Discover teams"
          }
          description={
            mine
              ? "Manage your team membership and invitations."
              : management
                ? "Review teams, rosters, join requests, and capacity."
                : "Find a team that matches your interests and engineering skills."
          }
          actions={create}
        />
        {!!invitations.length && (
          <Panel title="Your invitations">
            {invitations.map((r) => (
              <div className="list-line" key={r.team_id}>
                <strong>
                  {teams.find((t) => t.id === r.team_id)?.name ||
                    "Private team"}
                </strong>
                <RequestButtons request={r} />
              </div>
            ))}
          </Panel>
        )}
        {mine ? (
          <Panel>
            <Empty
              title="You haven’t joined a team yet"
              icon={UsersRound}
              action={<More href="/teams">Discover teams</More>}
            />
          </Panel>
        ) : teams.length ? (
          <div className="cards-grid">
            {teams.map((t) => {
              const roster = members.filter((m) => m.team_id === t.id);
              const lead = profiles.find(
                (p) => p.id === roster.find((m) => m.role === "lead")?.user_id,
              );
              return (
                <Panel key={t.id}>
                  <div className="team-card">
                    <div className="split">
                      <span
                        className="team-symbol"
                        style={
                          t.avatar_url?.startsWith("https://")
                            ? {
                                backgroundImage:
                                  "url(" + JSON.stringify(t.avatar_url) + ")",
                              }
                            : undefined
                        }
                      >
                        {t.avatar_url ? "" : t.name.slice(0, 2).toUpperCase()}
                      </span>
                      <Badge
                        tone={roster.length < t.capacity ? "green" : "amber"}
                      >
                        {!t.published
                          ? "Private"
                          : roster.length < t.capacity
                            ? "Recruiting"
                            : "Full"}
                      </Badge>
                    </div>
                    <h2>
                      <Link href={"/teams/" + t.id}>{t.name}</Link>
                    </h2>
                    <p>{t.description || "No team description."}</p>
                    <div className="tags">
                      {[...t.tags, ...t.skills].map((v, i) => (
                        <Badge key={v + i}>{v}</Badge>
                      ))}
                    </div>
                    <div className="split">
                      <div className="avatar-stack">
                        {roster.slice(0, 6).map((m) => (
                          <Avatar
                            key={m.user_id}
                            person={profiles.find((p) => p.id === m.user_id)}
                          />
                        ))}
                      </div>
                      <small>
                        {roster.length}/{t.capacity} members
                      </small>
                    </div>
                    <div className="split">
                      <small>
                        {lead ? lead.full_name + " · Lead" : "Team lead"}
                      </small>
                      <More href={"/teams/" + t.id}>View team</More>
                    </div>
                  </div>
                </Panel>
              );
            })}
          </div>
        ) : (
          <Panel>
            <Empty
              title="No teams have been published"
              detail="Create a team to start collaborating."
              icon={UsersRound}
            />
          </Panel>
        )}
      </>
    );
  }
  const team = teams.find((t) => t.id === selected);
  if (!team) notFound();
  const roster = members.filter((m) => m.team_id === team.id);
  const manage =
    ctx.mentor || (own?.team_id === team.id && own.role === "lead");
  const ownRequest = requests.find(
    (r) =>
      r.team_id === team.id && r.user_id === user.id && r.kind === "request",
  );
  const ownInvite = requests.find(
    (r) =>
      r.team_id === team.id &&
      r.user_id === user.id &&
      r.kind === "invitation" &&
      r.status === "pending",
  );
  const [projects, activity] = await Promise.all([
    rows<Project>(
      client.from("projects").select("*").eq("team_id", team.id).order("name"),
    ),
    rows<Activity>(
      client
        .from("activity_logs")
        .select("*")
        .eq("team_id", team.id)
        .order("created_at", { ascending: false })
        .limit(15),
    ),
  ]);
  return (
    <>
      <PageHead
        title={team.name}
        description={team.description}
        actions={
          manage ? (
            <>
              {roster.some((m) => m.role === "member") && (
                <Dialog
                  title="Transfer team leadership"
                  trigger="Transfer lead"
                  variant="outline"
                >
                  <ActionForm
                    operation="team.transfer"
                    hidden={{ id: team.id }}
                    label="Transfer leadership"
                    confirm="Transfer leadership to this member?"
                  >
                    <Select
                      label="New team lead"
                      name="user"
                      blank="Select a student"
                      required
                      options={roster
                        .filter((m) => m.role === "member")
                        .map((m) => ({
                          value: m.user_id,
                          label:
                            profiles.find((p) => p.id === m.user_id)
                              ?.full_name || m.user_id,
                        }))}
                    />
                  </ActionForm>
                </Dialog>
              )}
              <Dialog title="Edit team" trigger="Edit team" variant="outline">
                <ActionForm operation="team.update" hidden={{ id: team.id }}>
                  <TeamFields team={team} max={ctx.settings.max_team_size} />
                </ActionForm>
              </Dialog>
              <Dialog title="Create project" trigger="Create project">
                <ProjectForm
                  team={team.id}
                  profiles={profiles.filter((p) =>
                    roster.some((m) => m.user_id === p.id),
                  )}
                />
              </Dialog>
            </>
          ) : ownInvite ? (
            <RequestButtons request={ownInvite} />
          ) : !own && !ownRequest && roster.length < team.capacity ? (
            <ActionForm
              operation="team.request"
              hidden={{ id: team.id, user: "", kind: "request" }}
              compact
              label="Request to join"
            />
          ) : ownRequest ? (
            <Badge>{ownRequest.status}</Badge>
          ) : null
        }
      />
      <div className="tags">
        {[...team.tags, ...team.skills].map((tag, i) => (
          <Badge key={tag + i}>{tag}</Badge>
        ))}
        <Badge tone="rose">
          {Math.max(0, team.capacity - roster.length)} open positions
        </Badge>
      </div>
      <div className="dashboard-grid">
        <Panel
          title="Team members"
          description={roster.length + " of " + team.capacity + " seats filled"}
        >
          {roster.map((m) => {
            const p = profiles.find((p) => p.id === m.user_id);
            return (
              <div className="list-line" key={m.user_id}>
                <div className="person">
                  <Avatar person={p} />
                  <strong>{p?.full_name || p?.username || "Student"}</strong>
                  <Badge>{m.role}</Badge>
                </div>
                {m.role === "member" && (manage || m.user_id === user.id) && (
                  <ActionForm
                    compact
                    operation="team.remove"
                    hidden={{ id: team.id, user: m.user_id }}
                    label={m.user_id === user.id ? "Leave" : "Remove"}
                    variant="outline"
                    confirm="Remove this membership?"
                  />
                )}
              </div>
            );
          })}
        </Panel>
        <Panel title="Projects">
          {projects.length ? (
            projects.map((p) => (
              <Link className="list-line" key={p.id} href={"/projects/" + p.id}>
                <strong>
                  {p.key} · {p.name}
                </strong>
                <Badge>{p.status}</Badge>
              </Link>
            ))
          ) : (
            <Empty title="No projects to show" icon={FolderKanban} />
          )}
        </Panel>
      </div>
      {manage && (
        <div className="dashboard-grid">
          <Panel title="Join requests and invitations">
            {requests.filter((r) => r.team_id === team.id).length ? (
              requests
                .filter((r) => r.team_id === team.id)
                .map((r) => (
                  <div className="list-line" key={r.kind + r.user_id}>
                    <span>
                      {profiles.find((p) => p.id === r.user_id)?.full_name ||
                        "Student"}{" "}
                      <Badge>
                        {r.kind} · {r.status}
                      </Badge>
                    </span>
                    {r.kind === "request" && r.status === "pending" && (
                      <RequestButtons request={r} />
                    )}
                  </div>
                ))
            ) : (
              <Empty title="No membership requests" />
            )}
          </Panel>
          <Panel title="Invite a student">
            <div className="padded">
              <ActionForm
                operation="team.request"
                hidden={{ id: team.id, kind: "invitation" }}
                label="Send invitation"
              >
                <Select
                  name="user"
                  label="Student"
                  blank="Select a student"
                  required
                  options={profiles
                    .filter(
                      (p) =>
                        p.id !== user.id &&
                        !members.some((m) => m.user_id === p.id) &&
                        (!ctx.mentor || studentIds.has(p.id)),
                    )
                    .map((p) => ({
                      value: p.id,
                      label: p.full_name || p.username || p.id,
                    }))}
                />
              </ActionForm>
            </div>
          </Panel>
        </div>
      )}
      {(manage || own?.team_id === team.id) && (
        <Panel title="Team activity">
          <Timeline profiles={profiles} activity={activity} />
        </Panel>
      )}
    </>
  );
}
function RequestButtons({ request: r }: { request: RequestRow }) {
  return (
    <div className="row-actions">
      {(["accepted", "rejected"] as const).map((decision) => (
        <ActionForm
          key={decision}
          operation="team.resolve"
          hidden={{ id: r.team_id, user: r.user_id, kind: r.kind, decision }}
          compact
          label={
            decision === "accepted"
              ? r.kind === "request"
                ? "Approve"
                : "Accept"
              : "Decline"
          }
          variant={decision === "accepted" ? "default" : "outline"}
        />
      ))}
    </div>
  );
}
export async function ProjectsIndex({ ctx }: { ctx: Context }) {
  const accessible = await rows<Project>(
    ctx.client
      .from("projects")
      .select("*")
      .eq("workspace_id", ctx.id)
      .order("name"),
  );
  const items = ctx.mentor
    ? accessible.filter(
        (project) =>
          project.team_id === null && project.lead_id === ctx.user.id,
      )
    : accessible;
  return (
    <>
      <PageHead
        title="Projects"
        description={
          ctx.mentor
            ? "Your personal projects. Review team projects from Team Management."
            : "Browse, organize, and reorder the engineering projects you can access."
        }
        actions={
          <>
            <Dialog title="Create personal project" trigger="New project">
              <ProjectForm profiles={[]} />
            </Dialog>
            <Button asChild variant="outline">
              <Link href={ctx.mentor ? "/mentor/teams" : "/my-team"}>
                {ctx.mentor ? "Manage teams" : "Manage team projects"}
              </Link>
            </Button>
          </>
        }
      />
      {items.length ? (
        <ProjectGrid projects={items} scope={ctx.id + ":" + ctx.user.id} />
      ) : (
        <Panel>
          <Empty
            title="No projects yet"
            icon={FolderKanban}
            action={<More href="/teams">Browse teams</More>}
          />
        </Panel>
      )}
    </>
  );
}
