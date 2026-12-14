import assert from "node:assert/strict";
import test from "node:test";
import { workspaceColorFor } from "../lib/workspace-color";

test("workspace colors are stable and vary across workspaces", () => {
  assert.deepEqual(workspaceColorFor("team-alpha"), workspaceColorFor("team-alpha"));
  const accents = new Set(
    ["personal", "team-alpha", "team-beta", "team-gamma"].map(
      (value) => workspaceColorFor(value).accent,
    ),
  );
  assert.ok(accents.size > 1);
});
