import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Activity as ActivityIcon,
  CalendarDays,
  Columns3,
  FolderKanban,
  GitBranch,
  Layers3,
  LayoutDashboard,
  Settings,
  SquareCheck,
  type LucideIcon,
} from "lucide-react";
import { rows, type Context } from "@/lib/supabase";
import { descendantProgress, displayDate } from "@/lib/domain";
import {
  issueTypes,
  projectStatuses,
  statuses,
  type Activity,
  type FileRow,
  type Issue,
  type Profile,
  type Project,
} from "@/lib/types";
import { ActionForm, Dialog, Field, Files, Select, TextArea } from "./forms";
import {
  Avatar,
  Badge,
  Empty,
  Meter,
  More,
  PageHead,
  Panel,
  Table,
  Timeline,
} from "./presentation";
import { Button } from "./ui/button";
import { Board } from "./board";
import { IssueForm } from "./issue-form";
import { GitHubProject } from "./github-project";

type ProjectMember = { user_id: string };
type Sprint = {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  status: string;
};
type SprintItem = { sprint_id: string; issue_id: string };
type Milestone = {
  id: string;
  title: string;
  due_on: string;
  completed: boolean;
};
type Comment = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
};

export function ProjectForm({
  team,
  project,
  profiles,
}: {
  team?: string;
  project?: Project;
  profiles: Profile[];
}) {
  const personal = !team && (!project || project.team_id === null);
  return (
    <ActionForm
      operation={project ? "project.update" : "project.create"}
      hidden={project ? { id: project.id } : { team_id: team ?? "" }}
      label={project ? "Save project" : "Create project"}
    >
      <Field label="Project name" name="name" value={project?.name} required />
      <TextArea
        label="Description"
        name="description"
        value={project?.description}
      />
      <div className="form-grid">
        <Select
          label="Project status"
          name="status"
          options={projectStatuses}
          value={project?.status}
        />
        {!personal && (
          <Select
            label="Project lead"
            name="lead_id"
            options={profiles.map((p) => ({
              value: p.id,
              label: p.full_name || p.username || p.id,
            }))}
            blank="Team lead (default)"
            value={project?.lead_id}
          />
        )}
        <Field
          label="Start date"
          name="starts_on"
          type="date"
          value={project?.starts_on}
        />
        <Field
          label="Expected completion"
          name="due_on"
          type="date"
          value={project?.due_on}
        />
      </div>
      <Field label="Tags" name="tags" value={project?.tags.join(", ")} />
    </ActionForm>
  );
}
export async function FileLinks({
  ctx,
  files,
}: {
  ctx: Context;
  files: FileRow[];
}) {
  const signed = await Promise.all(
    files.map(async (f) => ({
      f,
      result: await ctx.client.storage
        .from("jeera-files")
        .createSignedUrl(f.path, 300, { download: f.filename }),
    })),
  );
  return signed.length ? (
    <div className="file-links">
      {signed.map(({ f, result }) =>
        result.data ? (
          <a key={f.id} href={result.data.signedUrl}>
            {f.filename}
          </a>
        ) : (
          <small key={f.id}>{f.filename} · unavailable</small>
        ),
      )}
    </div>
  ) : null;
}

async function projectData(ctx: Context, pid: string) {
  const { client } = ctx;
  const { data, error } = await client
    .from("projects")
    .select("*")
    .eq("workspace_id", ctx.id)
    .eq("id", pid)
    .maybeSingle();
  if (error) throw Error(error.message);
  if (!data) notFound();
  const project = data as Project;
  const [issues, profiles, team, projectMembers, manage] = await Promise.all([
    rows<Issue>(
      client
        .from("issues")
        .select("*")
        .eq("project_id", pid)
        .order("number")
        .limit(10000),
    ),
    rows<Profile>(client.from("profiles").select("*").order("full_name")),
    project.team_id
      ? rows<ProjectMember>(
          client
            .from("team_members")
            .select("user_id")
            .eq("team_id", project.team_id),
        )
      : Promise.resolve([] as ProjectMember[]),
    rows<ProjectMember>(
      client.from("project_members").select("user_id").eq("project_id", pid),
    ),
    client.rpc("manages_project", { p: pid }),
  ]);
  const eligible = new Set([...team, ...projectMembers].map((m) => m.user_id));
  const canUseSelf = project.team_id === null || eligible.has(ctx.user.id);
  const people = profiles.filter((p) =>
    manage.data
      ? eligible.has(p.id) || (canUseSelf && p.id === ctx.user.id)
      : p.id === ctx.user.id,
  );
  return {
    project,
    issues,
    profiles,
    projectMembers,
    people,
    manage: Boolean(manage.data),
  };
}

function IssueTable({
  issues,
  profiles,
}: {
  issues: Issue[];
  profiles: Profile[];
}) {
  return issues.length ? (
    <Table headers={["Issue", "Type", "Status", "Priority", "Assignee", "Due"]}>
      {issues.map((i) => (
        <tr key={i.id}>
          <td>
            <Link href={"/issues/" + i.id}>
              <small>{i.issue_key}</small>
              {i.title}
            </Link>
          </td>
          <td className="capital">{i.type}</td>
          <td>
            <Badge>{i.status}</Badge>
          </td>
          <td>
            <Badge>{i.priority}</Badge>
          </td>
          <td>
            <Avatar person={profiles.find((p) => p.id === i.assignee_id)} />
          </td>
          <td>{displayDate(i.due_on)}</td>
        </tr>
      ))}
    </Table>
  ) : (
    <Empty title="No matching issues" icon={SquareCheck} />
  );
}
function Tree({ items, all }: { items: Issue[]; all: Issue[] }) {
  function render(i: Issue) {
    const children = items.filter((v) => v.parent_id === i.id);
    const row = (
      <>
        <span className={"type-icon " + i.type}>
          {i.type === "epic" ? (
            <Layers3 size={15} />
          ) : i.type === "story" ? (
            <GitBranch size={15} />
          ) : (
            <SquareCheck size={15} />
          )}
        </span>
        <Link href={"/issues/" + i.id}>
          <small>{i.issue_key}</small> {i.title}
        </Link>
        <Badge>{i.status}</Badge>
        {(i.type === "epic" || i.type === "story") && (
          <span className="tree-progress">
            <Meter value={descendantProgress(i, all)} />
            {descendantProgress(i, all)}%
          </span>
        )}
      </>
    );
    return children.length ? (
      <li key={i.id}>
        <details open={i.type === "epic"}>
          <summary>{row}</summary>
          <ul>{children.map(render)}</ul>
        </details>
      </li>
    ) : (
      <li className="tree-leaf" key={i.id}>
        {row}
      </li>
    );
  }
  return items.length ? (
    <ul className="tree">
      {items
        .filter((i) => !items.some((p) => p.id === i.parent_id))
        .map(render)}
    </ul>
  ) : (
    <Empty title="No issues yet" icon={Layers3} />
  );
}
const tabs = [
  "Overview",
  "Board",
  "Epics",
  "Sprints",
  "Activity",
  "GitHub",
  "Settings",
];
const tabIcons: Record<string, LucideIcon> = {
  Overview: LayoutDashboard,
  Board: Columns3,
  Epics: Layers3,
  Sprints: CalendarDays,
  Activity: ActivityIcon,
  GitHub: GitBranch,
  Settings: Settings,
};
export async function ProjectPage({
  ctx,
  id,
  tab = "overview",
  filter,
  notice,
}: {
  ctx: Context;
  id: string;
  tab?: string;
  filter?: string;
  notice?: string;
}) {
  const { client, user } = ctx;
  const { project, issues, profiles, projectMembers, people, manage } =
    await projectData(ctx, id);
  const create = (
    <Dialog title="Create issue" trigger="Create issue">
      <IssueForm
        project={id}
        issues={issues}
        people={people}
        scale={ctx.settings.story_points}
        manage={manage}
        open
      />
    </Dialog>
  );
  const tasks = issues.filter((i) => i.type === "task" || i.type === "subtask");
  const show = filter ? issues.filter((i) => i.type === filter) : issues;
  const lead = profiles.find((profile) => profile.id === project.lead_id);
  if (tab === "backlog" || tab === "list")
    redirect("/projects/" + id + "/board");
  if (
    !tabs.some((t) => t.toLowerCase() === tab) ||
    (tab === "settings" && !manage)
  )
    notFound();
  return (
    <>
      <PageHead
        kicker={project.key + " / Project"}
        title={project.name}
        description={project.description}
        actions={
          <div className="row-actions project-head-meta">
            {lead && (
              <span className="project-lead">
                <Avatar person={lead} />
                <span>{lead.full_name || lead.username || "Project lead"}</span>
              </span>
            )}
            {project.team_id ? null : <Badge>Personal</Badge>}
            <Badge tone="rose">{project.status}</Badge>
          </div>
        }
      />
      <nav className="tabs" aria-label="Project views">
        {tabs
          .filter((t) => t !== "Settings" || manage)
          .map((t) => {
            const Icon = tabIcons[t];
            return (
              <Link
                key={t}
                href={
                  "/projects/" +
                  id +
                  (t === "Overview" ? "" : "/" + t.toLowerCase())
                }
                aria-current={t.toLowerCase() === tab ? "page" : undefined}
              >
                <Icon size={14} />
                {t}
              </Link>
            );
          })}
      </nav>
      {tab === "board" && (
        <Board
          issues={issues}
          profiles={profiles}
          manage={manage}
          userId={user.id}
          create={create}
        />
      )}
      {tab === "epics" && (
        <>
          <form className="filter-bar" method="get">
            <Select
              label="Issue type"
              name="type"
              options={issueTypes}
              blank="All issue types"
              value={filter}
            />
            <Button variant="outline">Filter</Button>
            <div className="push-right">{create}</div>
          </form>
          <Panel title="Issue hierarchy">
            <Tree items={show} all={issues} />
          </Panel>
        </>
      )}
      {tab === "overview" && (
        <>
          <div className="dashboard-grid">
            <Panel title="Delivery progress">
              <div className="padded">
                <Meter
                  value={
                    tasks.length
                      ? Math.round(
                          (tasks.filter((i) => i.status === "Done").length /
                            tasks.length) *
                            100,
                        )
                      : 0
                  }
                />
                <p>
                  {tasks.filter((i) => i.status === "Done").length} of{" "}
                  {tasks.length} tasks and subtasks done
                </p>
                <p className="muted">
                  Start {displayDate(project.starts_on)} · Due{" "}
                  {displayDate(project.due_on)}
                </p>
                <div className="tags">
                  {project.tags.map((tag) => (
                    <Badge key={tag}>{tag}</Badge>
                  ))}
                </div>
              </div>
            </Panel>
            <Milestones ctx={ctx} id={id} manage={manage} />
          </div>
          <Panel title="Issue hierarchy" action={create}>
            <Tree items={issues} all={issues} />
          </Panel>
        </>
      )}
      {tab === "sprints" && (
        <Sprints ctx={ctx} id={id} manage={manage} issues={issues} />
      )}
      {tab === "activity" && (
        <Panel title="Project activity">
          <Timeline
            profiles={profiles}
            activity={await rows<Activity>(
              client
                .from("activity_logs")
                .select("*")
                .eq("project_id", id)
                .order("created_at", { ascending: false })
                .limit(100),
            )}
          />
        </Panel>
      )}
      {tab === "github" && (
        <GitHubProject ctx={ctx} id={id} manage={manage} notice={notice} />
      )}
      {tab === "settings" && (
        <div className="dashboard-grid">
          <Panel title="Project settings">
            <div className="padded">
              <ProjectForm project={project} profiles={people} />
            </div>
          </Panel>
          <Panel title="Explicit project access">
            <div className="padded">
              <ActionForm
                operation="project.member"
                hidden={{ id }}
                label="Grant access"
              >
                <Select
                  label="Workspace member"
                  name="user"
                  options={profiles
                    .filter(
                      (p) => !projectMembers.some((m) => m.user_id === p.id),
                    )
                    .map((p) => ({
                      value: p.id,
                      label: p.full_name || p.username || p.id,
                    }))}
                  required
                  blank="Choose a member"
                />
              </ActionForm>
            </div>
            {projectMembers.map((m) => (
              <div className="list-line" key={m.user_id}>
                <span>
                  {profiles.find((p) => p.id === m.user_id)?.full_name ||
                    m.user_id}
                </span>
                <ActionForm
                  operation="project.member"
                  hidden={{ id, user: m.user_id, remove: "on" }}
                  compact
                  label="Remove"
                  variant="outline"
                  confirm="Revoke this project access?"
                />
              </div>
            ))}
          </Panel>
        </div>
      )}
    </>
  );
}
async function Milestones({
  ctx,
  id,
  manage,
}: {
  ctx: Context;
  id: string;
  manage: boolean;
}) {
  const milestones = await rows<Milestone>(
    ctx.client
      .from("project_milestones")
      .select("*")
      .eq("project_id", id)
      .order("due_on"),
  );
  return (
    <Panel
      title="Milestones"
      action={
        manage && (
          <Dialog title="Add milestone" trigger="Milestone" variant="outline">
            <ActionForm
              operation="milestone.create"
              hidden={{ id }}
              label="Add milestone"
            >
              <Field name="title" label="Title" required />
              <Field name="due_on" label="Due date" type="date" required />
            </ActionForm>
          </Dialog>
        )
      }
    >
      {milestones.length ? (
        milestones.map((m) => (
          <div className="list-line" key={m.id}>
            <span>
              {m.title}
              <small>
                {displayDate(m.due_on)} · {m.completed ? "Complete" : "Open"}
              </small>
            </span>
            {manage && (
              <ActionForm
                operation="milestone.toggle"
                hidden={{ id: m.id, completed: m.completed ? "" : "on" }}
                label={m.completed ? "Reopen" : "Complete"}
                variant="outline"
                compact
              />
            )}
          </div>
        ))
      ) : (
        <Empty title="No milestones yet" icon={FolderKanban} />
      )}
    </Panel>
  );
}
async function Sprints({
  ctx,
  id,
  manage,
  issues,
}: {
  ctx: Context;
  id: string;
  manage: boolean;
  issues: Issue[];
}) {
  const [sprints, items] = await Promise.all([
    rows<Sprint>(
      ctx.client
        .from("sprints")
        .select("*")
        .eq("project_id", id)
        .order("starts_on"),
    ),
    rows<SprintItem>(
      ctx.client.from("sprint_issues").select("*").eq("project_id", id),
    ),
  ]);
  return (
    <>
      <Panel
        title="Sprints"
        action={
          manage && (
            <Dialog title="Create sprint" trigger="Create sprint">
              <ActionForm
                operation="sprint.create"
                hidden={{ id }}
                label="Create sprint"
              >
                <Field label="Sprint name" name="name" required />
                <Field label="Start" name="starts_on" type="date" required />
                <Field label="End" name="ends_on" type="date" required />
              </ActionForm>
            </Dialog>
          )
        }
      >
        {!sprints.length && <Empty title="No sprints yet" />}
      </Panel>
      {sprints.map((s) => (
        <Panel
          key={s.id}
          title={s.name}
          description={
            displayDate(s.starts_on) +
            " – " +
            displayDate(s.ends_on) +
            " · " +
            s.status
          }
        >
          {manage && (
            <div className="padded form-grid">
              <ActionForm
                operation="sprint.status"
                hidden={{ id: s.id }}
                label="Update sprint"
              >
                <Select
                  name="status"
                  label="Sprint status"
                  options={["Planned", "Active", "Completed"]}
                  value={s.status}
                />
              </ActionForm>
              <ActionForm
                operation="sprint.issue"
                hidden={{ id, sprint_id: s.id }}
                label="Add issue"
              >
                <Select
                  label="Issue"
                  name="issue_id"
                  options={issues
                    .filter(
                      (i) =>
                        !items.some(
                          (v) => v.sprint_id === s.id && v.issue_id === i.id,
                        ),
                    )
                    .map((i) => ({
                      value: i.id,
                      label: i.issue_key + " · " + i.title,
                    }))}
                  required
                  blank="Select issue"
                />
              </ActionForm>
            </div>
          )}
          {issues
            .filter((i) =>
              items.some((v) => v.sprint_id === s.id && v.issue_id === i.id),
            )
            .map((i) => (
              <div className="list-line" key={i.id}>
                <Link href={"/issues/" + i.id}>
                  {i.issue_key} · {i.title}
                </Link>
                {manage && (
                  <ActionForm
                    compact
                    variant="outline"
                    label="Remove"
                    operation="sprint.issue"
                    hidden={{
                      id,
                      sprint_id: s.id,
                      issue_id: i.id,
                      remove: "on",
                    }}
                  />
                )}
              </div>
            ))}
        </Panel>
      ))}
    </>
  );
}
export async function IssuePage({ ctx, id }: { ctx: Context; id: string }) {
  const { client } = ctx;
  const item = (
    await rows<Issue>(client.from("issues").select("*").eq("id", id))
  )[0];
  if (!item) notFound();
  const { project, issues, profiles, people, manage } = await projectData(
    ctx,
    item.project_id,
  );
  const [comments, files, activity] = await Promise.all([
    rows<Comment>(
      client
        .from("issue_comments")
        .select("*")
        .eq("issue_id", id)
        .order("created_at"),
    ),
    rows<FileRow>(
      client.from("issue_attachments").select("*").eq("issue_id", id),
    ),
    rows<Activity>(
      client
        .from("activity_logs")
        .select("*")
        .eq("issue_id", id)
        .order("created_at", { ascending: false })
        .limit(40),
    ),
  ]);
  const chain: Issue[] = [];
  let parent = issues.find((i) => i.id === item.parent_id);
  while (parent) {
    chain.unshift(parent);
    parent = issues.find((i) => i.id === parent?.parent_id);
  }
  const create =
    item.type !== "subtask" &&
    (manage || item.type === "story" || item.type === "task");
  return (
    <>
      <nav className="issue-crumbs" aria-label="Issue hierarchy">
        <Link href={"/projects/" + project.id + "/epics"}>{project.name}</Link>
        {chain.map((i) => (
          <Link href={"/issues/" + i.id} key={i.id}>
            {i.issue_key}
          </Link>
        ))}
        <strong>{item.issue_key}</strong>
      </nav>
      <PageHead
        title={item.title}
        description={item.issue_key + " · " + item.type}
        actions={
          <>
            {create && (
              <Dialog
                title="Create child issue"
                trigger={"Add " + issueTypes[issueTypes.indexOf(item.type) + 1]}
              >
                <IssueForm
                  project={project.id}
                  issues={issues}
                  people={people}
                  scale={ctx.settings.story_points}
                  manage={manage}
                  parent={item}
                />
              </Dialog>
            )}
            {manage && (
              <Dialog title="Edit issue" trigger="Edit issue" variant="outline">
                <IssueForm
                  project={project.id}
                  issues={issues}
                  people={people}
                  scale={ctx.settings.story_points}
                  manage
                  item={item}
                />
              </Dialog>
            )}
          </>
        }
      />
      <div className="dashboard-grid">
        <Panel title="Description">
          <div className="padded preserve">
            {item.description || "No description."}
            {item.acceptance_criteria && (
              <>
                <h3>Acceptance criteria</h3>
                <p>{item.acceptance_criteria}</p>
              </>
            )}
          </div>
        </Panel>
        <Panel title="Details">
          <div className="padded form-stack">
            <div className="split">
              <Badge>{item.status}</Badge>
              <Badge>{item.priority}</Badge>
              <Avatar
                person={profiles.find((p) => p.id === item.assignee_id)}
              />
            </div>
            <span>
              Due {displayDate(item.due_on)} · Reported by{" "}
              {profiles.find((p) => p.id === item.reporter_id)?.full_name ??
                "workspace member"}
            </span>
            {item.story_points !== null && (
              <span>{item.story_points} story points</span>
            )}
            {item.effort_hours !== null && (
              <span>{item.effort_hours} estimated hours</span>
            )}
            <div className="tags">
              {item.labels.map((l) => (
                <Badge key={l}>{l}</Badge>
              ))}
            </div>
            {(manage || item.assignee_id === ctx.user.id) && (
              <ActionForm
                operation="issue.move"
                hidden={{ id }}
                label="Update status"
              >
                <Select
                  label="Move to"
                  name="status"
                  options={statuses}
                  value={item.status}
                />
              </ActionForm>
            )}
          </div>
        </Panel>
      </div>
      <Panel title="Child issues">
        <IssueTable
          issues={issues.filter((i) => i.parent_id === id)}
          profiles={profiles}
        />
      </Panel>
      <Panel title="Attachments">
        <div className="padded">
          <FileLinks ctx={ctx} files={files} />
          <ActionForm
            operation="issue.file"
            hidden={{ id }}
            label="Upload files"
          >
            <Files />
          </ActionForm>
        </div>
      </Panel>
      <Panel title="Comments">
        {comments.map((c) => (
          <div className="list-line" key={c.id}>
            <div>
              <strong>
                {profiles.find((p) => p.id === c.author_id)?.full_name ??
                  "Student"}
              </strong>
              <small>{displayDate(c.created_at)}</small>
              <p className="preserve">{c.body}</p>
            </div>
          </div>
        ))}
        <div className="padded">
          <ActionForm
            operation="issue.comment"
            hidden={{ id }}
            label="Add comment"
          >
            <TextArea
              name="body"
              label="Comment"
              placeholder="Use @username to mention a teammate"
              required
            />
          </ActionForm>
        </div>
      </Panel>
      <Panel title="Issue activity">
        <Timeline profiles={profiles} activity={activity} />
      </Panel>
      <More href={"/projects/" + project.id + "/board"}>Back to board</More>
    </>
  );
}
