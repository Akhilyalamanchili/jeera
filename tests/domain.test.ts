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

test("parses issues, commit statuses, and merge queue webhooks", () => {
  const issue = parseEvents("issues", {
    action: "opened",
    repository: { id: 9, html_url: "https://github.com/acme/jeera" },
    sender: { login: "octocat" },
    issue: {
      number: 12,
      title: "JEA-7 Fix login",
      body: "Details",
      html_url: "https://github.com/acme/jeera/issues/12",
      state: "open",
      updated_at: "2026-12-14T10:00:00Z",
      user: { login: "octocat" },
    },
  }).events;
  assert.equal(issue.length, 1);
  assert.equal(issue[0].kind, "issue");
  assert.deepEqual(issue[0].keys, ["JEA-7"]);

  const status = parseEvents("status", {
    repository: { id: 9, html_url: "https://github.com/acme/jeera" },
    sender: { login: "ci" },
    sha: "abc123",
    state: "success",
    context: "checks/build",
    description: "JEA-7 passed",
    updated_at: "2026-12-14T11:00:00Z",
  }).events;
  assert.equal(status.length, 1);
  assert.equal(status[0].kind, "commit_status");
  assert.equal(status[0].state, "success");
  assert.deepEqual(status[0].keys, ["JEA-7"]);

  const merge = parseEvents("merge_group", {
    action: "checks_requested",
    repository: { id: 9, html_url: "https://github.com/acme/jeera" },
    sender: { login: "octocat" },
    merge_group: {
      head_sha: "def456",
      head_ref: "refs/heads/JEA-9-merge",
      head_commit: {
        message: "Merge JEA-9",
        timestamp: "2026-12-14T12:00:00Z",
      },
    },
  }).events;
  assert.equal(merge.length, 1);
  assert.equal(merge[0].kind, "merge_queue");
  assert.equal(merge[0].state, "checks_requested");
  assert.deepEqual(merge[0].keys, ["JEA-9"]);
});
