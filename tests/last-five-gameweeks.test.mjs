import test from "node:test";
import assert from "node:assert/strict";
import { selectRecentGameweeks } from "../utils/last-five-gameweeks.ts";

const events = Array.from({ length: 10 }, (_, index) => ({ id: index + 1, finished: index < 8 }));

test("selects only the five most recent finished gameweeks", () => {
  assert.deepEqual(selectRecentGameweeks(events, 9), [8, 7, 6, 5, 4]);
  assert.deepEqual(selectRecentGameweeks(events, 3), [3, 2, 1]);
});

test("handles preseason, custom limits, and incomplete gameweeks", () => {
  assert.deepEqual(selectRecentGameweeks(events, 0), []);
  assert.deepEqual(selectRecentGameweeks(events, 9, 0), []);
  assert.deepEqual(selectRecentGameweeks(events, 9, -1), []);
  assert.deepEqual(selectRecentGameweeks(events, 9, 2), [8, 7]);
  assert.deepEqual(selectRecentGameweeks([{ id: 2, finished: false }, { id: 1, finished: true }], 2), [1]);
});
