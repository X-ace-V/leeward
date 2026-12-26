import { expect, test } from "vitest";

import type { Risk } from "../api";
import { makeHeatPoint, makeStraightRoute } from "../testTrips";
import { planDrive } from "./drive";
import { glowLines, planGlow } from "./glow";

const drive = planDrive(makeStraightRoute([0, 0, 0]));
const hours = (risk: Risk): Risk[] => [0, risk];
// Along the road, though the server rounds their places a little.
const points = [
  makeHeatPoint(40, -100, hours(0)),
  makeHeatPoint(40.01, -99.49, hours(2)),
  makeHeatPoint(40, -99.01, hours(3)),
];

test("each checkpoint lights the road halfway to its neighbours, with the weather of its own place", () => {
  const pieces = planGlow([drive], { start: "", points });

  expect(pieces.map(({ risks }) => risks[1])).toEqual([2, 3]);
  expect(pieces.map(({ path }) => [path[0]![0], path.at(-1)![0]])).toEqual([
    [-99.75, -99.25],
    [-99.25, -99],
  ]);
});

test("neighbours with the same weather share a piece", () => {
  const stormy = [makeHeatPoint(40, -100, hours(2)), makeHeatPoint(40, -99, hours(2))];
  expect(planGlow([drive], { start: "", points: stormy })).toHaveLength(1);
});

test("a road where the weather stays calm has no glow", () => {
  expect(planGlow([drive], { start: "", points: points.slice(0, 1) })).toEqual([]);
});

test("a piece can be found by its place in the list", () => {
  const { features } = glowLines(planGlow([drive, drive], { start: "", points }));
  expect(features.map(({ id }) => id)).toEqual([0, 1, 2, 3]);
});
