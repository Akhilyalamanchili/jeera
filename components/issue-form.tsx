"use client";
import { useState } from "react";
import {
  issueTypes,
  statuses,
  priorities,
  type Issue,
  type IssueType,
  type Profile,
} from "@/lib/types";
import { ActionForm, Field, Select, TextArea } from "./forms";

export function IssueForm({
  project,
  issues,
  people,
  scale,
  manage,
  item,
  parent,
  open = false,
}: {
  project: string;
  issues: Issue[];
  people: Profile[];
  scale: number[];
  manage: boolean;
  item?: Issue;
  parent?: Issue;
  open?: boolean;
}) {
  const available = manage ? issueTypes : (["task", "subtask"] as const);
  const [type, setType] = useState<IssueType>(
    item?.type ??
      (parent
        ? issueTypes[issueTypes.indexOf(parent.type) + 1]
        : manage
          ? "epic"
          : "task"),
  );
  const parentType = issueTypes[issueTypes.indexOf(type) - 1];
  return (
    <ActionForm
      operation={item ? "issue.update" : "issue.create"}
      hidden={{
        ...(item
          ? { id: item.id }
          : { project_id: project, type, open: open ? "yes" : "" }),
        ...(type === "epic" ? { parent_id: "" } : {}),
        ...(type !== "story"
          ? { story_points: "", acceptance_criteria: "" }
          : {}),
      }}
      label={item ? "Save issue" : "Create issue"}
    >
      {!item && !parent && (
        <label>
          Issue type
          <select
            value={type}
            onChange={(e) => setType(e.target.value as IssueType)}
          >
            {available.map((v) => (
              <option key={v} value={v}>
                {v[0].toUpperCase() + v.slice(1)}
              </option>
            ))}
          </select>
        </label>
      )}
      {type !== "epic" && (
        <Select
          key={type}
          label={"Parent " + parentType}
          name="parent_id"
          value={item?.parent_id ?? parent?.id}
          blank="Select parent"
          options={issues
            .filter((i) => i.type === parentType)
            .map((i) => ({
              value: i.id,
              label: i.issue_key + " · " + i.title,
            }))}
          required
        />
      )}
      <Field label="Title" name="title" value={item?.title} required />
      <TextArea
        label={type === "story" ? "User story" : "Description"}
        name="description"
        value={item?.description}
        placeholder={
          type === "story" ? "As a …, I want …, so that …" : undefined
        }
      />
      {type === "story" && (
        <>
          <TextArea
            label="Acceptance criteria"
            name="acceptance_criteria"
            value={item?.acceptance_criteria}
          />
          <Select
            label="Story points"
            name="story_points"
            blank="Unestimated"
            value={item?.story_points?.toString()}
            options={scale.map(String)}
          />
        </>
      )}
      <div className="form-grid">
        <Select
          label="Status"
          name="status"
          options={statuses}
          value={item?.status}
        />
        <Select
          label="Priority"
          name="priority"
          options={priorities}
          value={item?.priority ?? "Medium"}
        />
        <Select
          label={type === "epic" ? "Owner" : "Assignee"}
          name="assignee_id"
          options={people.map((p) => ({
            value: p.id,
            label: p.full_name || p.username || p.id,
          }))}
          value={item?.assignee_id}
          blank="Unassigned"
        />
        <Field
          label="Estimated hours"
          name="effort_hours"
          type="number"
          min={0}
          value={item?.effort_hours}
        />
        <Field
          label="Start date"
          name="starts_on"
          type="date"
          value={item?.starts_on}
        />
        <Field
          label="Due date"
          name="due_on"
          type="date"
          value={item?.due_on}
        />
      </div>
      <Field
        label="Labels"
        name="labels"
        value={item?.labels.join(", ")}
        placeholder="Comma-separated labels"
      />
    </ActionForm>
  );
}
