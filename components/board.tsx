"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarDays, Search } from "lucide-react";
import { mutate } from "@/lib/actions";
import { displayDate } from "@/lib/domain";
import {
  statuses,
  priorities,
  type Issue,
  type IssueStatus,
  type Profile,
} from "@/lib/types";
import { Avatar, Badge } from "./presentation";

export function Board({
  issues,
  profiles,
  manage,
  userId,
  create,
}: {
  issues: Issue[];
  profiles: Profile[];
  manage: boolean;
  userId: string;
  create: React.ReactNode;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [assignee, setAssignee] = useState("");
  const [priority, setPriority] = useState("");
  const [type, setType] = useState("");
  const [drag, setDrag] = useState("");
  const [over, setOver] = useState("");
  const [optimistic, setOptimistic] = useState<Record<string, IssueStatus>>({});
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const filtered = issues.filter(
    (i) =>
      (i.type === "task" || i.type === "subtask") &&
      (!type || i.type === type) &&
      (!assignee || i.assignee_id === assignee) &&
      (!priority || i.priority === priority) &&
      (i.issue_key + " " + i.title)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const movable = (i: Issue) => manage || i.assignee_id === userId;
  function move(id: string, status: IssueStatus) {
    const item = issues.find((i) => i.id === id);
    setDrag("");
    setOver("");
    if (!item || !movable(item) || pending || item.status === status) return;
    setMessage("");
    setOptimistic({ [id]: status });
    start(async () => {
      const form = new FormData();
      form.set("operation", "issue.move");
      form.set("id", id);
      form.set("status", status);
      try {
        const result = await mutate({}, form);
        setMessage(result.error || "Issue moved.");
        router.refresh();
      } catch {
        setMessage("Could not move this issue. Try again.");
      } finally {
        setOptimistic({});
      }
    });
  }
  return (
    <>
      <div className="filter-bar board-filters">
        <label>
          <span className="sr-only">Search issues</span>
          <div className="search-control">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search issues"
            />
          </div>
        </label>
        <label>
          <span className="sr-only">Assignee</span>
          <select
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
          >
            <option value="">All assignees</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name || p.username}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Priority</span>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="">All priorities</option>
            {priorities.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Issue type</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All issue types</option>
            <option value="task">Tasks</option>
            <option value="subtask">Subtasks</option>
          </select>
        </label>
        <div className="push-right">{create}</div>
      </div>
      <p role="status" className={message ? "board-message" : "sr-only"}>
        {message}
      </p>
      <div className="board">
        {statuses.map((status, index) => {
          const cards = filtered.filter(
            (i) => (optimistic[i.id] ?? i.status) === status,
          );
          return (
            <section
              className={"board-column " + (over === status ? "drag-over" : "")}
              key={status}
              aria-label={status}
              onDragOver={(e) => {
                if (drag) {
                  e.preventDefault();
                  setOver(status);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                move(e.dataTransfer.getData("text/plain"), status);
              }}
            >
              <div className="column-head">
                <i className={"status-dot s" + index} />
                <h2>{status}</h2>
                <Badge>{cards.length}</Badge>
              </div>
              {cards.map((i) => (
                <article
                  className="issue-card"
                  key={i.id}
                  draggable={movable(i) && !pending}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", i.id);
                    setDrag(i.id);
                  }}
                  onDragEnd={() => {
                    setDrag("");
                    setOver("");
                  }}
                >
                  <div className="split">
                    <Link className="issue-key" href={"/issues/" + i.id}>
                      {i.issue_key}
                    </Link>
                    <Badge>{i.priority}</Badge>
                  </div>
                  <Link className="card-title" href={"/issues/" + i.id}>
                    {i.title}
                  </Link>
                  <small>
                    {i.type} ·{" "}
                    {issues.find((p) => p.id === i.parent_id)?.issue_key}
                  </small>
                  <div className="split">
                    <span className="due">
                      <CalendarDays size={13} />
                      {displayDate(i.due_on)}
                    </span>
                    <Avatar
                      person={profiles.find((p) => p.id === i.assignee_id)}
                    />
                  </div>
                  {movable(i) && (
                    <select
                      aria-label={"Move " + i.issue_key}
                      value={optimistic[i.id] ?? i.status}
                      disabled={pending}
                      onChange={(e) =>
                        move(i.id, e.target.value as IssueStatus)
                      }
                    >
                      {statuses.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  )}
                </article>
              ))}
              {!cards.length && <p className="column-empty">No issues</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}
