import { expect, test } from "vitest";

import type { Risk } from "../api";
import { makeHeatPoint, makeStraightRoute } from "../testTrips";
import {
  checkpointAtMile,
  forecastHour,
  hourAtMile,
  planDrive,
  riskStretches,
  truckMile,
  truckPosition,
} from "./drive";

const DEPARTURE = "2026-12-28T14:20:00Z";
const drive = planDrive(makeStraightRoute([0, 2, 2, 4, 0]));

test("a checkpoint colours the road halfway to its neighbours", () => {
  expect(drive.stretches).toEqual([
    { risk: 0, fromMile: 0, toMile: 12.5 },
    { risk: 2, fromMile: 12.5, toMile: 62.5 },
    { risk: 4, fromMile: 62.5, toMile: 87.5 },
    { risk: 0, fromMile: 87.5, toMile: 100 },
  ]);
});

test("the coloured miles add up to the miles by risk in the list", () => {
  // As the backend counts them for checkpoints at 0, 25, 50, 75 and 90 miles.
  const checkpoints = makeStraightRoute([1, 0, 3, 3, 1]).checkpoints;
  checkpoints[4]!.mile = 90;
  const miles = [0, 0, 0, 0, 0];
  for (const { risk, fromMile, toMile } of riskStretches(checkpoints)) {
    miles[risk]! += toMile - fromMile;
  }
  expect(miles).toEqual([25, 20, 0, 45, 0]);
});

test("a trip with only its two ends changes colour in the middle", () => {
  const { stretches } = planDrive(makeStraightRoute([0, 3]));
  expect(stretches.map(({ toMile }) => toMile)).toEqual([12.5, 25]);
});

test("the truck is at each checkpoint at its ETA, and stays at the end after that", () => {
  expect([0, 0.5, 0.75, 2].map((hour) => truckMile(drive, hour))).toEqual([0, 25, 37.5, 100]);
  expect(truckMile(drive, 48)).toBe(100);
  expect(truckPosition(drive, 48)).toEqual([-98, 40]);
  expect(hourAtMile(drive, 37.5)).toBe(0.75);
});

test("the checkpoint that speaks for a mile has the colour of the road there", () => {
  for (const { risk, fromMile, toMile } of drive.stretches) {
    for (const mile of [fromMile + 0.1, toMile - 0.1]) {
      expect(checkpointAtMile(drive, mile).risk).toBe(risk);
    }
  }
  expect(checkpointAtMile(drive, 100).mile).toBe(100);
});

test.each([
  [0, 0],
  [0.5, 0],
  [2 / 3, 0],
  [0.75, 1],
  [48, 48],
])("%d hours after leaving at 14:20, the forecast from 15:00 is at hour %i", (hour, expected) => {
  expect(forecastHour(DEPARTURE, "2026-12-28T15:00:00Z", hour)).toBe(expected);
});

test("the haze shows a checkpoint's own risk when the truck is there", () => {
  // A storm that passes: the risk at every hour is another one than an hour before or after.
  const risks = Array.from({ length: 49 }, (_, hour) => (hour % 5) as Risk);
  const { heatmap, checkpoints } = {
    heatmap: { start: "2026-12-28T15:00:00Z", point: makeHeatPoint(40, -100, risks) },
    // Forecast hours 15:00, 15:00, 16:00 and 16:00 for 14:20, 14:50, 15:20 and 15:50.
    checkpoints: makeStraightRoute([0, 0, 1, 1]).checkpoints,
  };
  for (const { eta, risk } of checkpoints) {
    const hour = (Date.parse(eta) - Date.parse(DEPARTURE)) / 3_600_000;
    expect(heatmap.point.risks[forecastHour(DEPARTURE, heatmap.start, hour)]).toBe(risk);
  }
});
