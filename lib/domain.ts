import type {
  Issue,
  Assignment,
  Target,
  Submission,
  Evaluation,
} from "./types";
export function descendantProgress(root: Issue, issues: Issue[]) {
  const children = new Map<string, Issue[]>();
  for (const issue of issues)
    if (issue.parent_id)
      children.set(issue.parent_id, [
        ...(children.get(issue.parent_id) ?? []),
        issue,
      ]);
  function leaves(issue: Issue): Issue[] {
    const next = children.get(issue.id);
    return next?.length
      ? next.flatMap(leaves)
      : issue.type === "task" || issue.type === "subtask"
        ? [issue]
        : [];
  }
  const work = leaves(root);
  return work.length
    ? Math.round(
        (work.filter((i) => i.status === "Done").length / work.length) * 100,
      )
    : 0;
}
export function assignmentStatus(
  a: Assignment,
  t?: Target,
  s?: Submission,
  e?: Evaluation,
  now = Date.now(),
) {
  if (!a.published_at) return "Draft";
  if (e) return e.status;
  if (s) return "Submitted";
  if (new Date(a.deadline).getTime() < now) return "Overdue";
  return t?.started_at ? "In Progress" : "Published";
}
export function initial(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "S"
  );
}
export function displayDate(date: string | null | undefined) {
  return date
    ? new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date(date))
    : "—";
}
