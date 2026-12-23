import test from "node:test";
import assert from "node:assert/strict";
import { mergeAgenda } from "../lib/cloud.ts";
import { empty } from "../lib/calendar.types.ts";

test("a importação preserva registros distintos e é idempotente", () => {
  const current = {
    ...empty,
    events: [{ id: "a" }],
    rules: [{ date: "2026-01-01", after: 0 }],
    leaves: ["a"],
  };
  const local = {
    ...empty,
    events: [{ id: "b" }],
    rules: [{ date: "2026-01-01", after: 60 }],
    leaves: ["a", "b"],
  };
  const merged = mergeAgenda(current, local);
  assert.deepEqual(merged.events, [{ id: "a" }, { id: "b" }]);
  assert.deepEqual(merged.rules, local.rules);
  assert.deepEqual(merged.leaves, ["a", "b"]);
  assert.deepEqual(mergeAgenda(merged, local), merged);
});
