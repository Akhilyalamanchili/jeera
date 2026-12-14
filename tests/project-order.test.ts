import assert from "node:assert/strict";
import test from "node:test";
import { applyProjectOrder, moveProjectId } from "../lib/project-order";

test("saved project order wins and new projects keep their original order", () => {
  const projects = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(
    applyProjectOrder(projects, ["c", "a"]).map((project) => project.id),
    ["c", "a", "b"],
  );
  assert.deepEqual(
    applyProjectOrder(projects, ["gone", "c", "c"]).map(
      (project) => project.id,
    ),
    ["c", "a", "b"],
  );
});

test("moving project ids supports dropping before and after a target", () => {
  assert.deepEqual(moveProjectId(["a", "b", "c"], "c", "a", "before"), [
    "c",
    "a",
    "b",
  ]);
  assert.deepEqual(moveProjectId(["a", "b", "c"], "a", "b", "after"), [
    "b",
    "a",
    "c",
  ]);
  assert.deepEqual(moveProjectId(["a", "b"], "a", "a", "after"), ["a", "b"]);
  assert.deepEqual(moveProjectId(["a", "b"], "a", "missing", "after"), [
    "a",
    "b",
  ]);
});
