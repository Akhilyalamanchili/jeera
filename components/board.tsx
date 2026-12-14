"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Clock3,
  ExternalLink,
  Filter,
  GitBranch,
  Layers3,
  Minus,
  Search,
  SquareCheck,
  X,
} from "lucide-react";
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

function TypeIcon({ type }: { type: Issue["type"] }) {
  const Icon =
    type === "epic" ? Layers3 : type === "story" ? GitBranch : SquareCheck;
  return (
    <span className={"board-type " + type} aria-hidden="true">
      <Icon size={13} />
    </span>
  );
}

function PriorityChip({ priority }: { priority: Issue["priority"] }) {
  const Icon =
    priority === "Critical" || priority === "High"
      ? ArrowUp
      : priority === "Medium"
        ? Minus
        : ArrowDown;
  return (
    <span
      className={"priority-chip priority-" + priority.toLowerCase()}
      title={"Priority: " + priority}
    >
      <Icon size={12} />
      {priority}
    </span>
  );
}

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
  const [order, setOrder] = useState("recent");
  const [onlyMine, setOnlyMine] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [drag, setDrag] = useState("");
  const [over, setOver] = useState("");
  const [optimistic, setOptimistic] = useState<Record<string, IssueStatus>>({});
  const [message, setMessage] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dragMoved = useRef(false);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const boardIssues = issues.filter(
    (issue) => issue.type === "task" || issue.type === "subtask",
  );
  const filtered = boardIssues.filter(
    (i) =>
      (!type || i.type === type) &&
      (!assignee || i.assignee_id === assignee) &&
      (!priority || i.priority === priority) &&
      (!onlyMine || i.assignee_id === userId) &&
      (!overdueOnly ||
        ((optimistic[i.id] ?? i.status) !== "Done" &&
          i.due_on !== null &&
          i.due_on < today)) &&
      (i.issue_key + " " + i.title)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const ordered = [...filtered].sort((a, b) => {
    if (order === "due")
      return (a.due_on ?? "9999-12-31").localeCompare(b.due_on ?? "9999-12-31");
    if (order === "priority")
      return priorities.indexOf(b.priority) - priorities.indexOf(a.priority);
    return b.created_at.localeCompare(a.created_at);
  });
  const movable = (i: Issue) => manage || i.assignee_id === userId;
  const hasFilters =
    Boolean(search) ||
    Boolean(assignee) ||
    Boolean(priority) ||
    Boolean(type) ||
    order !== "recent" ||
    onlyMine ||
    overdueOnly;
  const selected = selectedId
    ? issues.find((issue) => issue.id === selectedId)
    : undefined;
  const selectedParent = selected
    ? issues.find((issue) => issue.id === selected.parent_id)
    : undefined;

  function clearFilters() {
    setSearch("");
    setAssignee("");
    setPriority("");
    setType("");
    setOrder("recent");
    setOnlyMine(false);
    setOverdueOnly(false);
  }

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
              placeholder="Search board"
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
        <label>
          <span className="sr-only">Order issues</span>
          <select value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="recent">Recently created</option>
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
          </select>
        </label>
        <div className="push-right">{create}</div>
      </div>
      <div className="quick-filters" aria-label="Quick filters">
        <span className="quick-filters-label">
          <Filter size={13} />
          Quick filters
        </span>
        <button
          type="button"
          className={onlyMine ? "quick-filter active" : "quick-filter"}
          aria-pressed={onlyMine}
          onClick={() => setOnlyMine((value) => !value)}
        >
          Only my issues
        </button>
        <button
          type="button"
          className={overdueOnly ? "quick-filter active" : "quick-filter"}
          aria-pressed={overdueOnly}
          onClick={() => setOverdueOnly((value) => !value)}
        >
          Overdue
        </button>
        {hasFilters && (
          <button
            type="button"
            className="quick-filter clear"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        )}
        <span className="board-result-count">
          {filtered.length} of {boardIssues.length} issues
        </span>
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
                <span className="column-count">{cards.length}</span>
              </div>
              {ordered
                .filter((i) => (optimistic[i.id] ?? i.status) === status)
                .map((i) => {
                  const parent = issues.find((p) => p.id === i.parent_id);
                  const overdue =
                    (optimistic[i.id] ?? i.status) !== "Done" &&
                    i.due_on !== null &&
                    i.due_on < today;
                  return (
                    <article
                      className={
                        "issue-card priority-" + i.priority.toLowerCase()
                      }
                      key={i.id}
                      tabIndex={0}
                      draggable={movable(i) && !pending}
                      onClick={() => {
                        if (dragMoved.current) return;
                        setSelectedId(i.id);
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.target === event.currentTarget &&
                          (event.key === "Enter" || event.key === " ")
                        ) {
                          event.preventDefault();
                          setSelectedId(i.id);
                        }
                      }}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", i.id);
                        dragMoved.current = true;
                        setDrag(i.id);
                      }}
                      onDragEnd={() => {
                        setDrag("");
                        setOver("");
                        window.setTimeout(() => {
                          dragMoved.current = false;
                        }, 0);
                      }}
                    >
                      <div className="card-meta">
                        <Link
                          className="issue-key"
                          href={"/issues/" + i.id}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <TypeIcon type={i.type} />
                          {i.issue_key}
                        </Link>
                        <PriorityChip priority={i.priority} />
                      </div>
                      <button
                        type="button"
                        className="card-title"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedId(i.id);
                        }}
                      >
                        {i.title}
                      </button>
                      {(i.labels.length > 0 || parent) && (
                        <div className="card-tags">
                          {parent && (
                            <span className="card-parent">
                              {parent.issue_key}
                            </span>
                          )}
                          {i.labels.slice(0, 3).map((label) => (
                            <span className="card-label" key={label}>
                              {label}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="split card-foot">
                        <span className={overdue ? "due overdue" : "due"}>
                          <CalendarDays size={12} />
                          {displayDate(i.due_on)}
                        </span>
                        <span className="card-foot-right">
                          {i.effort_hours !== null && (
                            <span
                              className="card-effort"
                              title={i.effort_hours + " estimated hours"}
                            >
                              <Clock3 size={12} />
                              {i.effort_hours}h
                            </span>
                          )}
                          <Avatar
                            person={profiles.find(
                              (p) => p.id === i.assignee_id,
                            )}
                          />
                        </span>
                      </div>
                      {movable(i) && (
                        <select
                          aria-label={"Move " + i.issue_key}
                          value={optimistic[i.id] ?? i.status}
                          disabled={pending}
                          onClick={(event) => event.stopPropagation()}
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
                  );
                })}
              {!cards.length && <p className="column-empty">No issues</p>}
            </section>
          );
        })}
      </div>
      {selected && (
        <>
          <button
            type="button"
            className="peek-scrim"
            aria-label="Close issue details"
            onClick={() => setSelectedId(null)}
          />
          <aside
            className="issue-peek"
            role="dialog"
            aria-modal="true"
            aria-label={selected.issue_key + " details"}
          >
            <header className="peek-head">
              <div className="peek-key">
                <TypeIcon type={selected.type} />
                <span>{selected.issue_key}</span>
                <Badge>{optimistic[selected.id] ?? selected.status}</Badge>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Close issue details"
                onClick={() => setSelectedId(null)}
              >
                <X size={17} />
              </button>
            </header>
            <div className="peek-body">
              <h2>{selected.title}</h2>
              <div className="peek-tags">
                <PriorityChip priority={selected.priority} />
                <Badge>{selected.type}</Badge>
                {selected.labels.map((label) => (
                  <Badge key={label}>{label}</Badge>
                ))}
              </div>
              <section className="peek-section">
                <h3>Description</h3>
                <p className="preserve">
                  {selected.description || "No description yet."}
                </p>
                {selected.acceptance_criteria && (
                  <>
                    <h3>Acceptance criteria</h3>
                    <p className="preserve">{selected.acceptance_criteria}</p>
                  </>
                )}
              </section>
              <section className="peek-section">
                <h3>Details</h3>
                <div className="peek-details">
                  <div>
                    <span>Assignee</span>
                    <strong>
                      <Avatar
                        person={profiles.find(
                          (p) => p.id === selected.assignee_id,
                        )}
                      />
                      {profiles.find((p) => p.id === selected.assignee_id)
                        ?.full_name || "Unassigned"}
                    </strong>
                  </div>
                  <div>
                    <span>Reporter</span>
                    <strong>
                      {profiles.find((p) => p.id === selected.reporter_id)
                        ?.full_name || "Workspace member"}
                    </strong>
                  </div>
                  <div>
                    <span>Due date</span>
                    <strong>{displayDate(selected.due_on)}</strong>
                  </div>
                  {selected.effort_hours !== null && (
                    <div>
                      <span>Estimate</span>
                      <strong>{selected.effort_hours} h</strong>
                    </div>
                  )}
                  {selected.story_points !== null && (
                    <div>
                      <span>Story points</span>
                      <strong>{selected.story_points}</strong>
                    </div>
                  )}
                  {selectedParent && (
                    <div>
                      <span>Parent</span>
                      <strong>
                        <Link
                          href={"/issues/" + selectedParent.id}
                          onClick={() => setSelectedId(null)}
                        >
                          {selectedParent.issue_key} · {selectedParent.title}
                        </Link>
                      </strong>
                    </div>
                  )}
                </div>
              </section>
              {movable(selected) && (
                <section className="peek-section">
                  <h3>Move issue</h3>
                  <select
                    aria-label={"Move " + selected.issue_key}
                    value={optimistic[selected.id] ?? selected.status}
                    disabled={pending}
                    onChange={(e) =>
                      move(selected.id, e.target.value as IssueStatus)
                    }
                  >
                    {statuses.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </section>
              )}
              <Link
                className="peek-open"
                href={"/issues/" + selected.id}
                onClick={() => setSelectedId(null)}
              >
                Open full issue
                <ExternalLink size={14} />
              </Link>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
