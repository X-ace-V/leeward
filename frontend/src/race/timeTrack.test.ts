import { expect, test } from "vitest";

import { createTimeTrack } from "./timeTrack";

test("the drive fills most of the track, and the rest of the forecast the end of it", () => {
  const { driveShare, tailStart, shareOf } = createTimeTrack(8, 48);
  expect(shareOf(0)).toBe(0);
  expect(shareOf(4)).toBeCloseTo(driveShare / 2);
  expect(shareOf(8)).toBe(driveShare);
  expect(shareOf(8.001)).toBeCloseTo(tailStart!);
  expect(shareOf(48)).toBe(1);
});

test("a place on the track leads back to its hour, and the gap to the last arrival", () => {
  const { shareOf, hourAt } = createTimeTrack(8, 48);
  for (const hour of [0, 3, 8, 20, 48]) expect(hourAt(shareOf(hour))).toBeCloseTo(hour);
  expect(hourAt(0.72)).toBe(8);
});

test("a drive longer than the forecast has no tail", () => {
  const { tailStart, shareOf, hourAt } = createTimeTrack(50, 50);
  expect(tailStart).toBeNull();
  expect(shareOf(50)).toBe(1);
  expect(hourAt(0.5)).toBe(25);
});
