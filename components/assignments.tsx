import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { rows, type Context } from "@/lib/supabase";
import { assignmentStatus, displayDate } from "@/lib/domain";
import type {
  Assignment,
  Evaluation,
  FileRow,
  Profile,
  Submission,
  Target,
  Team,
} from "@/lib/types";
import { ActionForm, Dialog, Field, Files, Select, TextArea } from "./forms";
import { Badge, Empty, PageHead, Panel, Table } from "./presentation";
import { AssignmentForm } from "./assignment-form";
import { FileLinks } from "./projects";

export async function Assignments({
  ctx,
  id,
  management,
  filter,
}: {
  ctx: Context;
  id?: string;
  management?: boolean;
  filter?: string;
}) {
  const { client } = ctx;
  const assignments = await rows<Assignment>(
    id
      ? client
          .from("assignments")
          .select("*")
          .eq("workspace_id", ctx.id)
          .eq("id", id)
      : client
          .from("assignments")
          .select("*")
          .eq("workspace_id", ctx.id)
          .order("deadline"),
  );
  if (id && !assignments.length) notFound();
  const ids = assignments.map((a) => a.id);
  const [targets, profiles, teams, studentRows] = await Promise.all([
    ids.length
      ? rows<Target>(
          client
            .from("assignment_targets")
            .select("*")
            .in("assignment_id", ids),
        )
      : [],
    ctx.mentor
      ? rows<Profile>(client.from("profiles").select("*").order("full_name"))
      : [],
    ctx.mentor
      ? rows<Team>(
          client
            .from("teams")
            .select("*")
            .eq("workspace_id", ctx.id)
            .order("name"),
        )
      : [],
    ctx.mentor
      ? rows<{ user_id: string }>(
          client
            .from("workspace_members")
            .select("user_id")
            .eq("workspace_id", ctx.id)
            .eq("role", "student")
            .eq("active", true),
        )
      : [],
  ]);
  const subs = targets.length
    ? await rows<Submission>(
        client
          .from("assignment_submissions")
          .select("*")
          .in(
            "target_id",
            targets.map((t) => t.id),
          )
          .order("version", { ascending: false })
          .limit(10000),
      )
    : [];
  const reviews = subs.length
    ? await rows<Evaluation>(
        client
          .from("assignment_evaluations")
          .select("*")
          .in(
            "submission_id",
            subs.map((s) => s.id),
          )
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(10000),
      )
    : [];
  const status = (a: Assignment, t?: Target) => {
    const sub = subs.find((s) => s.target_id === t?.id);
    return assignmentStatus(
      a,
      t,
      sub,
      reviews.find((e) => e.submission_id === sub?.id),
    );
  };
  if (!id) {
    const list = assignments.filter(
      (a) =>
        !filter ||
        status(
          a,
          ctx.mentor
            ? undefined
            : targets.find((t) => t.assignment_id === a.id),
        ) === filter,
    );
    return (
      <>
        <PageHead
          title={management ? "Assignment management" : "Assignments"}
          description={
            ctx.mentor
              ? "Publish engineering assignments and review submissions."
              : "Review instructions, submit work, and track mentor feedback."
          }
          actions={
            ctx.mentor && (
              <Dialog title="Create assignment" trigger="Create assignment">
                <AssignmentForm
                  students={profiles
                    .filter((p) => studentRows.some((s) => s.user_id === p.id))
                    .map((p) => ({
                      value: p.id,
                      label: p.full_name || p.username || p.id,
                    }))}
                  teams={teams.map((t) => ({ value: t.id, label: t.name }))}
                />
              </Dialog>
            )
          }
        />
        {!ctx.mentor && (
          <nav className="tabs" aria-label="Assignment status">
            {[
              "All",
              "Published",
              "In Progress",
              "Submitted",
              "Under Review",
              "Revision Requested",
              "Evaluated",
              "Overdue",
            ].map((s) => (
              <Link
                key={s}
                href={
                  s === "All"
                    ? "/assignments"
                    : "/assignments?status=" + encodeURIComponent(s)
                }
                aria-current={(filter ?? "All") === s ? "page" : undefined}
              >
                {s === "Published" ? "New" : s}
              </Link>
            ))}
          </nav>
        )}
        <Panel title={filter || "All assignments"}>
          {list.length ? (
            <Table
              headers={[
                "Assignment",
                "Type",
                "Deadline",
                ctx.mentor ? "Recipients" : "Status",
                "Max marks",
              ]}
            >
              {list.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link href={"/assignments/" + a.id}>
                      <small>{ctx.mentor ? status(a) : "Assignment"}</small>
                      {a.title}
                    </Link>
                  </td>
                  <td className="capital">{a.type}</td>
                  <td>{displayDate(a.deadline)}</td>
                  <td>
                    {ctx.mentor ? (
                      targets.filter((t) => t.assignment_id === a.id).length
                    ) : (
                      <Badge>
                        {status(
                          a,
                          targets.find((t) => t.assignment_id === a.id),
                        )}
                      </Badge>
                    )}
                  </td>
                  <td>{a.max_marks}</td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty title="No assignments here yet" icon={ClipboardList} />
          )}
        </Panel>
      </>
    );
  }
  const a = assignments[0];
  const [references, attachments] = await Promise.all([
    rows<FileRow>(
      client.from("assignment_attachments").select("*").eq("assignment_id", id),
    ),
    subs.length
      ? rows<FileRow>(
          client
            .from("submission_attachments")
            .select("*")
            .in(
              "submission_id",
              subs.map((s) => s.id),
            ),
        )
      : [],
  ]);
  return (
    <>
      <PageHead
        kicker="Assignments"
        title={a.title}
        description={a.description}
        actions={
          <>
            <Badge tone="rose">
              {a.type === "team" ? "Team-based" : "Individual"} · {a.max_marks}{" "}
              marks
            </Badge>
            {ctx.mentor && !a.published_at && (
              <ActionForm
                operation="assignment.publish"
                hidden={{ id }}
                compact
                label="Publish assignment"
                confirm="Publish this assignment and notify its recipients?"
              />
            )}
          </>
        }
      />
      <div className="dashboard-grid">
        <Panel title="Instructions">
          <div className="padded preserve">
            <p>{a.instructions}</p>
            {a.requirements && (
              <>
                <h3>Submission requirements</h3>
                <p>{a.requirements}</p>
              </>
            )}
            {a.criteria && (
              <>
                <h3>Evaluation criteria</h3>
                <p>{a.criteria}</p>
              </>
            )}
            <FileLinks ctx={ctx} files={references} />
          </div>
        </Panel>
        <Panel title="Assignment details">
          <div className="padded">
            <p>
              Due{" "}
              {new Date(a.deadline).toLocaleString("en", { timeZone: "UTC" })}{" "}
              UTC
            </p>
            <p>
              {ctx.mentor
                ? targets.length + " recipient groups"
                : status(a, targets[0])}
            </p>
          </div>
        </Panel>
      </div>
      {targets.map((t) => {
        const history = subs.filter((s) => s.target_id === t.id);
        const latest = history[0];
        const current = status(a, t);
        const label = ctx.mentor
          ? t.user_id
            ? profiles.find((p) => p.id === t.user_id)?.full_name || "Student"
            : teams.find((team) => team.id === t.team_id)?.name || "Team"
          : "Your submission";
        return (
          <Panel
            key={t.id}
            title={label}
            action={<Badge tone="rose">{current}</Badge>}
          >
            {history.map((s) => (
              <details className="history" key={s.id} open={s.id === latest.id}>
                <summary>
                  Version {s.version} ·{" "}
                  {new Date(s.created_at).toLocaleString("en", {
                    timeZone: "UTC",
                  })}{" "}
                  UTC
                </summary>
                <div className="padded preserve">
                  {s.response && <p>{s.response}</p>}
                  {s.notes && <p>{s.notes}</p>}
                  <div className="file-links">
                    {s.repository_url && (
                      <a
                        href={s.repository_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        GitHub repository
                      </a>
                    )}
                    {s.deployment_url && (
                      <a
                        href={s.deployment_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Deployment
                      </a>
                    )}
                  </div>
                  <FileLinks
                    ctx={ctx}
                    files={attachments.filter((f) => f.submission_id === s.id)}
                  />
                  {reviews
                    .filter((e) => e.submission_id === s.id)
                    .map((e) => (
                      <div className="review-note" key={e.id}>
                        <Badge>{e.status}</Badge>{" "}
                        {e.marks !== null && (
                          <strong>
                            {e.marks} / {a.max_marks}
                          </strong>
                        )}
                        <p>{e.feedback}</p>
                        <small>{displayDate(e.created_at)}</small>
                      </div>
                    ))}
                </div>
              </details>
            ))}
            {ctx.mentor &&
              latest &&
              current !== "Evaluated" &&
              current !== "Revision Requested" && (
                <div className="padded">
                  <Dialog title="Review submission" trigger="Review submission">
                    <ActionForm
                      operation="assignment.review"
                      hidden={{ id: latest.id }}
                      label="Save evaluation"
                    >
                      <Select
                        name="decision"
                        label="Decision"
                        options={[
                          "Under Review",
                          "Revision Requested",
                          "Evaluated",
                        ]}
                      />
                      <Field
                        name="marks"
                        label={"Marks (max " + a.max_marks + ")"}
                        type="number"
                        min={0}
                        max={a.max_marks}
                      />
                      <TextArea name="feedback" label="Feedback" />
                    </ActionForm>
                  </Dialog>
                </div>
              )}
            {!ctx.mentor && (!latest || current === "Revision Requested") && (
              <div className="padded row-actions">
                {!t.started_at && !latest && (
                  <ActionForm
                    compact
                    variant="outline"
                    operation="assignment.start"
                    hidden={{ id: t.id }}
                    label="Mark in progress"
                  />
                )}
                <Dialog
                  title="Submit work"
                  trigger={latest ? "Submit revision" : "Submit work"}
                >
                  <ActionForm
                    operation="assignment.submit"
                    hidden={{ id: t.id }}
                    label="Submit version"
                  >
                    <TextArea label="Response" name="response" />
                    <Field
                      label="GitHub repository URL"
                      name="repository_url"
                      type="url"
                    />
                    <Field
                      label="Deployment URL"
                      name="deployment_url"
                      type="url"
                    />
                    <TextArea label="Notes" name="notes" />
                    <Files />
                  </ActionForm>
                </Dialog>
              </div>
            )}
            {!latest && ctx.mentor && (
              <Empty title="Awaiting submission" icon={ClipboardList} />
            )}
          </Panel>
        );
      })}
    </>
  );
}
