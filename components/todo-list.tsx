"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Plus, SquareCheck, SquarePen, X } from "lucide-react";
import { mutate } from "@/lib/actions";
import type { Todo } from "@/lib/types";

export function TodoList({ todos }: { todos: Todo[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function run(
    operation: string,
    fields: Record<string, string>,
    itemId: string,
  ) {
    setError("");
    setBusyId(itemId);
    const form = new FormData();
    form.set("operation", operation);
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    try {
      const result = await mutate({}, form);
      if (result.error) {
        setError(result.error);
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError("Unable to save your changes.");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function addTodo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = draft.trim();
    if (!title || busyId) return;
    setDraft("");
    const saved = await run("todo.create", { title }, "add");
    if (!saved) setDraft(title);
  }

  async function toggle(todo: Todo) {
    if (busyId) return;
    await run(
      "todo.toggle",
      { id: todo.id, completed: todo.completed ? "" : "on" },
      todo.id,
    );
  }

  async function remove(todo: Todo) {
    if (busyId) return;
    await run("todo.delete", { id: todo.id }, todo.id);
  }

  async function rename(todo: Todo, value: string) {
    setEditingId(null);
    const title = value.trim();
    if (!title || title === todo.title || busyId) return;
    await run("todo.rename", { id: todo.id, title }, todo.id);
  }

  const open = todos.filter((todo) => !todo.completed);
  const done = todos.filter((todo) => todo.completed);

  function renderItem(todo: Todo) {
    const editing = editingId === todo.id;
    return (
      <li
        key={todo.id}
        className={"todo-item" + (todo.completed ? " done" : "")}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={todo.completed}
          aria-label={
            (todo.completed ? "Mark as open: " : "Complete: ") + todo.title
          }
          className={"todo-check" + (todo.completed ? " done" : "")}
          disabled={busyId !== null}
          onClick={() => toggle(todo)}
        >
          {todo.completed && <Check size={12} strokeWidth={3} />}
        </button>
        {editing ? (
          <input
            className="todo-edit"
            autoFocus
            defaultValue={todo.title}
            maxLength={240}
            aria-label="Edit to-do"
            onBlur={(event) => rename(todo, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              } else if (event.key === "Escape") {
                setEditingId(null);
              }
            }}
          />
        ) : (
          <span
            className="todo-title"
            title="Double-click to edit"
            onDoubleClick={() => setEditingId(todo.id)}
          >
            {todo.title}
          </span>
        )}
        <span className="todo-item-actions">
          <button
            type="button"
            className="todo-icon"
            aria-label={"Rename " + todo.title}
            title="Rename"
            disabled={busyId !== null}
            onClick={() => setEditingId(todo.id)}
          >
            <SquarePen size={13} />
          </button>
          <button
            type="button"
            className="todo-icon"
            aria-label={"Delete " + todo.title}
            title="Delete"
            disabled={busyId !== null}
            onClick={() => remove(todo)}
          >
            <X size={14} />
          </button>
        </span>
      </li>
    );
  }

  const addForm = (
    <form className="todo-add" onSubmit={addTodo}>
      <Plus size={16} />
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Add a task…"
        aria-label="Add a to-do"
        maxLength={240}
        disabled={busyId === "add"}
      />
    </form>
  );

  return (
    <div className="todo-list full">
      <div className="todo-head full-head">
        <div>
          <strong>
            <SquareCheck size={15} />
            Personal checklist
          </strong>
          <small>
            {open.length} open · {done.length} completed
          </small>
        </div>
      </div>
      {addForm}
      {error && (
        <p role="alert" className="todo-error">
          {error}
        </p>
      )}
      <ul className="todo-items">{open.map(renderItem)}</ul>
      {!open.length && (
        <p className="todo-empty">No open tasks. Add one above.</p>
      )}
      {!!done.length && (
        <>
          <div className="todo-group-label">Completed</div>
          <ul className="todo-items">{done.map(renderItem)}</ul>
        </>
      )}
    </div>
  );
}
