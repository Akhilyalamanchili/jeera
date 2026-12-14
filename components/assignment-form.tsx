"use client";
import { useState } from "react";
import {
  ActionForm,
  Check,
  Field,
  Files,
  Select,
  TextArea,
  type Option,
} from "./forms";
export function AssignmentForm({
  students,
  teams,
}: {
  students: Option[];
  teams: Option[];
}) {
  const [type, setType] = useState("individual");
  return (
    <ActionForm
      operation="assignment.create"
      label="Save assignment"
      hidden={{ type }}
    >
      <Field name="title" label="Title" required />
      <TextArea name="description" label="Description" required />
      <TextArea name="instructions" label="Instructions" required />
      <div className="form-grid">
        <label>
          Assignment type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="individual">Individual</option>
            <option value="team">Team-based</option>
          </select>
        </label>
        <Field
          name="deadline"
          label="Deadline (UTC)"
          type="datetime-local"
          required
        />
        <Field
          name="max_marks"
          label="Maximum marks"
          type="number"
          min={0.01}
          required
        />
      </div>
      <Check
        name="batch"
        label={
          type === "team" ? "Assign to all teams" : "Assign to all students"
        }
        checked
      />
      <Select
        key={type}
        name="recipients"
        label={type === "team" ? "Select teams" : "Select students"}
        options={type === "team" ? teams : students}
        multiple
      />
      <TextArea name="criteria" label="Evaluation criteria" />
      <TextArea name="requirements" label="Submission requirements" />
      <Files label="Reference files" />
      <Check name="publish" label="Publish and notify recipients" checked />
    </ActionForm>
  );
}
