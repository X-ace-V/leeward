import { expect, test } from "vitest";

import { readableHour, readableStep } from "./readableTime";

test.each([
  [0.9, 5],
  [9.4, 15],
  [20, 30],
  [50, 60],
])("a drive of %d hours counts in steps of %i minutes", (hours, minutes) => {
  expect(readableStep(hours) * 60).toBe(minutes);
});

test("the time is rounded down while it plays, and exact at rest", () => {
  const state = { hour: 4.4, weatherSeconds: 0 };
  expect(readableHour({ ...state, status: "playing" }, 9)).toBe(4.25);
  expect(readableHour({ ...state, status: "paused" }, 9)).toBe(4.4);
});
