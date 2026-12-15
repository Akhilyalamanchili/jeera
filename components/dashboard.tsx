import { Suspense } from "react";
import { assignmentData } from "@/lib/assignment-data";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FolderKanban,
  ListTodo,
  TriangleAlert,
  UsersRound,
  GitPullRequest,
  Settings2,
} from "lucide-react";
import type { Context } from "@/lib/supabase";
import { rows, workspaceProjects } from "@/lib/supabase";
import type { Activity, Announcement, Issue, Profile, Team } from "@/lib/types";
import { assignmentStatus, displayDate } from "@/lib/domain";
import {
  Badge,
  Empty,
  More,
  PageHead,
  Panel,
  Timeline,
  Meter,
  Table,
} from "./presentation";
import { Button } from "./ui/button";
import { Board } from "./board";

type Query = Record<string, string | string[] | undefined>;
const today = () => new Date().toISOString().slice(0, 10);
const now = () => Date.now();
const work = (i: Issue) => i.type === "task" || i.type === "subtask";
function Stats({
  values,
}: {
  values: {
    label: string;
    value: number | string;
    icon: typeof ListTodo;
    tone: string;
    foot: string;
  }[];
}) {
  return (
    <div className="stats-grid">
      {values.map((s) => (
        <div className="stat-card" key={s.label}>
          <div className="stat-top">
            <span className={"stat-icon " + s.tone}>
              <s.icon size={18} />
            </span>
            <span>{s.label}</span>
          </div>
          <strong>{s.value}</strong>
          <small>{s.foot}</small>
        </div>
      ))}
    </div>
  );
}
async function loadBoard(ctx: Context) {
  const { client } = ctx;
  const [projects, issues, profiles] = await Promise.all([
    workspaceProjects(ctx),
    rows<Issue>(
      client
        .from("issues")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10000),
    ),
    rows<Profile>(
      client
        .from("profiles")
        .select("id,full_name,username,avatar_url")
        .order("full_name"),
    ),
  ]);
  return { projects, issues, profiles };
}

type BoardData = ReturnType<typeof loadBoard>;

async function WorkspaceBoard({
  data,
  project,
  userId,
}: {
  data: BoardData;
  project: string;
  userId: string;
}) {
  const { projects, issues, profiles } = await data;
  const ids = new Set(projects.map((p) => p.id));
  return (
    <Board
      issues={issues.filter(
        (i) => ids.has(i.project_id) && (!project || i.project_id === project),
      )}
      profiles={profiles}
      manage={false}
      userId={userId}
      create={null}
    />
  );
}

type DashboardProps = {
  ctx: Context | null;
  mode?: string;
  query?: Query;
  student?: { id: string; name: string; teamId?: string };
};

export function Dashboard(props: DashboardProps) {
  const { ctx, mode = "dashboard", query = {}, student } = props;
  const boardView = mode === "dashboard";
  const mentor = mode === "mentor" || mode === "analytics";
  const progress = mode === "tasks";
  const name = ctx?.profile?.full_name?.split(" ")[0];
  const data = ctx ? loadBoard(ctx) : null;
  const project = typeof query.project === "string" ? query.project : "";
  return (
    <>
      <PageHead
        kicker={
          mentor
            ? "Workspace management"
            : progress
              ? student
                ? "Student progress"
                : "Personal workspace"
              : undefined
        }
        title={
          mentor
            ? mode === "analytics"
              ? "Analytics"
              : "Overview"
            : progress
              ? student
                ? student.name + " · Progress"
                : "My tasks"
              : boardView
                ? "Workspace board"
                : name
                  ? "Welcome back, " + name
                  : "Workspace overview"
        }
        description={
          mentor
            ? "Track engineering delivery and assignment progress across your workspace."
            : progress
              ? student
                ? "Review assigned work, deadlines and contribution history."
                : "Review your assigned work, deadlines and contributions."
              : boardView
                ? "Track work across projects from backlog to done."
                : "Here’s what’s happening across your engineering workspace."
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link
                href={
                  student
                    ? "/mentor/members"
                    : mentor
                      ? "/mentor/analytics"
                      : "/my-tasks"
                }
              >
                <CalendarDays size={16} />
                {student
                  ? "All students"
                  : mentor
                    ? "View analytics"
                    : "My progress"}
              </Link>
            </Button>
            <Button asChild>
              <Link href={mentor ? "/mentor/assignments" : "/projects"}>
                {mentor ? (
                  <ClipboardList size={16} />
                ) : (
                  <FolderKanban size={16} />
                )}{" "}
                {mentor ? "Manage assignments" : "View projects"}
              </Link>
            </Button>
          </>
        }
      />
      {!ctx && (
        <section className="connect-banner">
          <div className="connect-symbol">
            <Settings2 size={21} />
          </div>
          <div>
            <strong>Connect your workspace</strong>
            <p>Configure Supabase to sign in and start collaborating.</p>
          </div>
          <More href="/login">Sign in</More>
        </section>
      )}

      {boardView && ctx && data && (
        <Suspense fallback={<p role="status">Loading board…</p>}>
          <WorkspaceBoard data={data} project={project} userId={ctx.user.id} />
        </Suspense>
      )}
      <Suspense fallback={<p role="status">Loading workspace details…</p>}>
        <DashboardDetails {...props} data={data} />
      </Suspense>
    </>
  );
}

async function DashboardDetails({
  ctx,
  mode = "dashboard",
  query = {},
  student,
  data,
}: DashboardProps & { data: BoardData | null }) {
  const mentor = mode === "mentor" || mode === "analytics";
  const progress = mode === "tasks";
  const client = ctx?.client;
  const subject = student?.id ?? ctx?.user.id;
  const relevantActivity =
    client && ctx
      ? client.from("activity_logs").select("*").eq("workspace_id", ctx.id)
      : null;
  if (relevantActivity && subject && !mentor)
    relevantActivity.or("actor_id.eq." + subject + ",subject_id.eq." + subject);
  const project = typeof query.project === "string" ? query.project : "";
  const from = typeof query.from === "string" ? query.from : "";
  const to = typeof query.to === "string" ? query.to : "";
  const values = client
    ? await Promise.all([
        data,
        rows<Activity>(
          relevantActivity!
            .order("created_at", { ascending: false })
            .limit(progress ? 100 : 12),
        ),
        assignmentData(ctx),
        rows<Announcement>(
          client
            .from("announcements")
            .select("*")
            .eq("workspace_id", ctx.id)
            .order("created_at", { ascending: false })
            .limit(5),
        ),
        mentor
          ? rows<Team>(
              client.from("teams").select("*").eq("workspace_id", ctx.id),
            )
          : Promise.resolve([]),
        mentor
          ? client
              .from("workspace_members")
              .select("user_id", { count: "exact", head: true })
              .eq("workspace_id", ctx.id)
              .eq("active", true)
              .eq("role", "student")
          : Promise.resolve({ count: 0 }),
      ])
    : null;
  const [board, activity, history, announcements, teams, memberCount] =
    values ?? [null, [], null, [], [], { count: 0 }];
  const rawProjects = [...(board?.projects ?? [])].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  const allIssues = board?.issues ?? [];
  const profiles = board?.profiles ?? [];
  const {
    assignments: allAssignments,
    targets,
    submissions,
    evaluations,
  } = history ?? {
    assignments: [],
    targets: [],
    submissions: [],
    evaluations: [],
  };
  const projects = ctx?.mentor
    ? rawProjects.filter((p) => p.team_id !== null)
    : rawProjects;
  const studentTargets = student
    ? targets.filter(
        (t) =>
          t.user_id === student.id ||
          (student.teamId && t.team_id === student.teamId),
      )
    : targets;
  const assignments = student
    ? allAssignments.filter(
        (a) =>
          studentTargets.some((t) => t.assignment_id === a.id) &&
          a.published_at,
      )
    : allAssignments;
  const projectIds = new Set(projects.map((p) => p.id));
  const inRange = (date: string) =>
    (!from || date.slice(0, 10) >= from) && (!to || date.slice(0, 10) <= to);
  const scoped = allIssues.filter(
    (i) =>
      projectIds.has(i.project_id) &&
      (!project || i.project_id === project) &&
      (mentor || i.assignee_id === subject) &&
      (!progress || inRange(i.completed_at || i.created_at)),
  );
  const tasks = scoped.filter(work);
  const done = tasks.filter((i) => i.status === "Done");
  const active = tasks.filter((i) => i.status === "In Progress");
  const overdue = tasks.filter(
    (i) => i.status !== "Done" && i.due_on && i.due_on < today(),
  );
  const blocked = tasks.filter((i) => i.status === "Blocked");
  const deadlines = tasks
    .filter((i) => i.status !== "Done" && i.due_on)
    .sort((a, b) => (a.due_on ?? "").localeCompare(b.due_on ?? ""));
  const submissionByTarget = new Map(
    [...submissions].reverse().map((s) => [s.target_id, s]),
  );
  const evaluationBySubmission = new Map(
    [...evaluations].reverse().map((e) => [e.submission_id, e]),
  );
  const assignmentIds = new Set(assignments.map((a) => a.id));
  const targetInfo = studentTargets
    .filter((t) => assignmentIds.has(t.assignment_id))
    .map((t) => {
      const submission = submissionByTarget.get(t.id);
      const evaluation = submission
        ? evaluationBySubmission.get(submission.id)
        : undefined;
      return { target: t, submission, evaluation };
    });
  const pending = targetInfo.filter(
    (v) =>
      v.submission && (!v.evaluation || v.evaluation.status === "Under Review"),
  ).length;
  const completedAssignments = targetInfo.filter(
    (v) => v.evaluation?.status === "Evaluated",
  ).length;
  const visibleActivity = activity.filter(
    (a) =>
      (mentor || a.actor_id === subject || a.subject_id === subject) &&
      (!project || a.project_id === project) &&
      (!progress || inRange(a.created_at)),
  );
  const stat = (
    label: string,
    value: number,
    icon: typeof ListTodo,
    tone: string,
    foot: string,
  ) => ({ label, value: ctx ? value : "—", icon, tone, foot });
  const boardView = mode === "dashboard";
  return (
    <>
      {progress && (
        <form className="filter-bar" method="get">
          {student && <input type="hidden" name="member" value={student.id} />}
          <label>
            Project
            <select name="project" defaultValue={project}>
              <option value="">All projects</option>
              {projects.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <input type="date" name="from" defaultValue={from} />
          </label>
          <label>
            To
            <input type="date" name="to" defaultValue={to} />
          </label>
          <Button variant="outline">Apply filters</Button>
        </form>
      )}
      {!boardView && (
        <Stats
          values={
            mentor
              ? [
                  stat(
                    "Students",
                    memberCount.count ?? 0,
                    UsersRound,
                    "rose",
                    "Active students",
                  ),
                  stat(
                    "Active teams",
                    teams.filter((t) => t.published).length,
                    UsersRound,
                    "blue",
                    "Published teams",
                  ),
                  stat(
                    "Active projects",
                    projects.filter((p) => p.status === "Active").length,
                    FolderKanban,
                    "violet",
                    "Projects in delivery",
                  ),
                  stat(
                    "Total epics",
                    scoped.filter((i) => i.type === "epic").length,
                    BookOpen,
                    "rose",
                    "Engineering objectives",
                  ),
                  stat(
                    "Total stories",
                    scoped.filter((i) => i.type === "story").length,
                    BookOpen,
                    "blue",
                    "Product requirements",
                  ),
                  stat(
                    "Total tasks",
                    tasks.length,
                    ListTodo,
                    "violet",
                    "Tasks and subtasks",
                  ),
                  stat(
                    "Completed tasks",
                    done.length,
                    CheckCircle2,
                    "green",
                    "Moved to Done",
                  ),
                  stat(
                    "Blocked tasks",
                    blocked.length,
                    TriangleAlert,
                    "rose",
                    "Needs attention",
                  ),
                  stat(
                    "Overdue tasks",
                    overdue.length,
                    Clock3,
                    "amber",
                    "Past due date",
                  ),
                  stat(
                    "Active assignments",
                    assignments.filter(
                      (a) =>
                        a.published_at &&
                        new Date(a.deadline).getTime() >= now(),
                    ).length,
                    ClipboardList,
                    "violet",
                    "Published and open",
                  ),
                  stat(
                    "Pending submissions",
                    pending,
                    Clock3,
                    "amber",
                    "Awaiting evaluation",
                  ),
                  stat(
                    "Evaluated submissions",
                    completedAssignments,
                    CheckCircle2,
                    "green",
                    "Graded and recorded",
                  ),
                ]
              : [
                  stat(
                    "Assigned to me",
                    tasks.length,
                    ListTodo,
                    "violet",
                    "Across your projects",
                  ),
                  stat(
                    "In progress",
                    active.length,
                    Clock3,
                    "blue",
                    "Currently underway",
                  ),
                  stat(
                    "Completed",
                    done.length,
                    CheckCircle2,
                    "green",
                    "Moved to Done",
                  ),
                  stat(
                    progress ? "Blocked" : "Overdue",
                    progress ? blocked.length : overdue.length,
                    TriangleAlert,
                    "rose",
                    progress ? "Needs attention" : "Past due date",
                  ),
                ]
          }
        />
      )}
      {mentor ? (
        <Panel
          title="Team delivery"
          description="Open a team to inspect its projects and issue hierarchy."
        >
          {teams.length ? (
            <Table headers={["Team", "Projects", "Completed work", "Blocked"]}>
              {teams.map((t) => {
                const teamProjects = projects.filter((p) => p.team_id === t.id);
                const teamTasks = tasks.filter((i) =>
                  teamProjects.some((p) => p.id === i.project_id),
                );
                return (
                  <tr key={t.id}>
                    <td>
                      <Link href={"/teams/" + t.id}>{t.name}</Link>
                    </td>
                    <td>{teamProjects.length}</td>
                    <td>
                      {teamTasks.filter((i) => i.status === "Done").length} /{" "}
                      {teamTasks.length}
                    </td>
                    <td>
                      {teamTasks.filter((i) => i.status === "Blocked").length}
                    </td>
                  </tr>
                );
              })}
            </Table>
          ) : (
            <Empty title="No teams yet" icon={UsersRound} />
          )}
        </Panel>
      ) : (
        <>
          {!boardView && (
            <div className="dashboard-grid">
              <Panel
                title={student ? "Assigned work" : "My work"}
                description="Tasks and subtasks assigned to you"
                action={!progress && <More href="/my-tasks">View all</More>}
              >
                {tasks.length ? (
                  <Table headers={["Issue", "Status", "Due"]}>
                    {tasks.slice(0, progress ? 100 : 7).map((i) => (
                      <tr key={i.id}>
                        <td>
                          <Link href={"/issues/" + i.id}>
                            <small>{i.issue_key}</small>
                            {i.title}
                          </Link>
                        </td>
                        <td>
                          <Badge>{i.status}</Badge>
                        </td>
                        <td>{displayDate(i.due_on)}</td>
                      </tr>
                    ))}
                  </Table>
                ) : (
                  <Empty
                    title="No assigned work yet"
                    detail="Tasks assigned to you will show up here."
                    icon={ListTodo}
                  />
                )}
              </Panel>
              <Panel
                title="Upcoming deadlines"
                description="Your next due dates"
                action={<CalendarDays className="muted" size={18} />}
              >
                <div>
                  {deadlines.length ? (
                    deadlines.slice(0, 6).map((i) => (
                      <Link
                        className="list-line"
                        href={"/issues/" + i.id}
                        key={i.id}
                      >
                        <span>
                          {i.issue_key} · {i.title}
                        </span>
                        <Badge>{displayDate(i.due_on)}</Badge>
                      </Link>
                    ))
                  ) : (
                    <Empty
                      title="No upcoming deadlines"
                      detail="Project due dates will appear here."
                      icon={CalendarDays}
                    />
                  )}
                </div>
              </Panel>
            </div>
          )}
          {progress && (
            <Panel title="Delivery progress">
              <div className="padded">
                <Meter
                  value={
                    tasks.length
                      ? Math.round((done.length / tasks.length) * 100)
                      : 0
                  }
                />
                <p>
                  {done.length} of {tasks.length} completed · {overdue.length}{" "}
                  overdue ·{" "}
                  {scoped
                    .filter((i) => i.type === "story" && i.status === "Done")
                    .reduce((sum, i) => sum + (i.story_points ?? 0), 0)}{" "}
                  completed story points
                </p>
              </div>
            </Panel>
          )}
        </>
      )}
      <div className="dashboard-grid">
        <Panel
          title={progress ? "Contribution timeline" : "Recent activity"}
          description="Updates from engineering work"
          action={<GitPullRequest size={18} className="muted" />}
        >
          <Timeline activity={visibleActivity} profiles={profiles} />
        </Panel>
        <Panel
          title={mentor ? "Assignment performance" : "Assignments"}
          description={
            mentor
              ? "Submission and evaluation rates"
              : "Track your current submissions"
          }
          action={
            <More href={mentor ? "/mentor/assignments" : "/assignments"}>
              View all
            </More>
          }
        >
          {assignments.length ? (
            assignments.slice(0, 8).map((a) => {
              const matches = targetInfo.filter(
                (v) => v.target.assignment_id === a.id,
              );
              const submitted = matches.filter((v) => v.submission).length;
              const scores = matches.flatMap((v) =>
                v.evaluation?.marks == null ? [] : [v.evaluation.marks],
              );
              return (
                <Link
                  className="list-line"
                  key={a.id}
                  href={"/assignments/" + a.id}
                >
                  <div>
                    <strong>{a.title}</strong>
                    <small>
                      {mentor
                        ? matches.length +
                          " assigned · " +
                          (matches.length
                            ? Math.round((submitted / matches.length) * 100)
                            : 0) +
                          "% submitted · " +
                          (matches.length - submitted) +
                          " pending · " +
                          matches.filter(
                            (v) =>
                              v.evaluation?.status === "Revision Requested",
                          ).length +
                          " revisions" +
                          (scores.length
                            ? " · Avg " +
                              (
                                scores.reduce((s, v) => s + v, 0) /
                                scores.length
                              ).toFixed(1) +
                              "/" +
                              a.max_marks
                            : "")
                        : "Due " + displayDate(a.deadline)}
                    </small>
                  </div>
                  <Badge>
                    {mentor
                      ? a.published_at
                        ? "Published"
                        : "Draft"
                      : assignmentStatus(
                          a,
                          matches[0]?.target,
                          matches[0]?.submission,
                          matches[0]?.evaluation,
                        )}
                  </Badge>
                </Link>
              );
            })
          ) : (
            <Empty
              title="No assignments yet"
              detail="Published assignments will appear here."
              icon={ClipboardList}
            />
          )}
        </Panel>
      </div>
      <Panel
        title={progress ? "Active projects" : "Projects"}
        description="Engineering projects in your workspace"
        action={<More href="/projects">All projects</More>}
      >
        {projects.filter((p) => !progress || p.status === "Active").length ? (
          projects
            .filter((p) => !progress || p.status === "Active")
            .slice(0, 8)
            .map((p) => (
              <Link className="list-line" key={p.id} href={"/projects/" + p.id}>
                <span>
                  <Badge tone="rose">{p.key}</Badge> {p.name}
                </span>
                <ArrowUpRight size={16} />
              </Link>
            ))
        ) : (
          <Empty
            title="No projects to show"
            detail={
              ctx
                ? "Projects you can access will appear here."
                : "Connect Supabase to load workspace projects."
            }
            icon={FolderKanban}
          />
        )}
      </Panel>
      {!!announcements.length && (
        <Panel title="Announcements">
          {announcements.map((a) => (
            <div className="list-line" key={a.id}>
              <div>
                <strong>{a.title}</strong>
                <p className="preserve">{a.body}</p>
              </div>
            </div>
          ))}
        </Panel>
      )}
    </>
  );
}
