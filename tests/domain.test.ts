import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { issueKeys, parseEvents, verifySignature } from "../lib/github-events";
import {
  assignmentStatus,
  descendantProgress,
  projectKey,
} from "../lib/domain";
import type { Assignment, Issue, Submission } from "../lib/types";
test("validates the signed raw webhook body and matches issue keys", () => {
  const body = Buffer.from('{"ref":"refs/heads/feature/JEA-42-retrieval"}');
  const signature =
    "sha256=" + createHmac("sha256", "key").update(body).digest("hex");
  assert.equal(verifySignature(body, signature, "key"), true);
  assert.equal(
    verifySignature(Buffer.concat([body, Buffer.from(" ")]), signature, "key"),
    false,
  );
  assert.deepEqual(issueKeys("feature/jea-42-update", "JEA-42 and MLX-1"), [
    "JEA-42",
    "MLX-1",
  ]);
  assert.equal(
    parseEvents("push", JSON.parse(body.toString())).events.length,
    0,
  );
});
test("progress counts actionable descendants without counting parent tasks twice", () => {
  const epic = { id: "e", type: "epic" } as Issue;
  const issue = (
    id: string,
    parent_id: string,
    type: Issue["type"],
    status: Issue["status"],
  ) => ({ id, parent_id, type, status }) as Issue;
  const descendants = [
    issue("s", "e", "story", "Done"),
    issue("t", "s", "task", "Done"),
    issue("u", "t", "subtask", "In Progress"),
    issue("v", "s", "task", "Done"),
  ];
  assert.equal(descendantProgress(epic, descendants), 50);
  assert.equal(descendantProgress(epic, []), 0);
});
test("submission remains submitted past the deadline until explicitly evaluated", () => {
  const a = {
    published_at: "2026-01-01",
    deadline: "2026-01-02",
  } as Assignment;
  assert.equal(
    assignmentStatus(
      a,
      undefined,
      undefined,
      undefined,
      Date.parse("2026-03-01"),
    ),
    "Overdue",
  );
  assert.equal(
    assignmentStatus(
      a,
      undefined,
      {} as Submission,
      undefined,
      Date.parse("2026-03-01"),
    ),
    "Submitted",
  );
});

test("generates valid project keys from names", () => {
  assert.equal(projectKey("My Project"), "MYP");
  assert.equal(projectKey("123 ideas"), "P12");
  assert.equal(projectKey("A"), "AX");
  assert.equal(projectKey("!!!"), "PRJ");
  for (const name of ["My Project", "123 ideas", "A", "!!!", "x".repeat(50)])
    assert.match(projectKey(name), /^[A-Z][A-Z0-9]{1,9}$/);
});
