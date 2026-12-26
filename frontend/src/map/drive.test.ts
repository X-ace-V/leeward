import { expect, test } from "vitest";

import { makeStraightRoute } from "../testTrips";
import {
  causeStretches,
  fastestDrive,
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
  expect(drive.stretches).toMatchObject([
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

test("neighbours with the same cause are one stretch with its worst risk, and calm ones are none", () => {
  const { checkpoints } = makeStraightRoute([0, 1, 3, 2, 0, 1]);
  checkpoints[3]!.cause = "snow";
  expect(causeStretches(checkpoints)).toEqual([
    { cause: "wind", risk: 3, fromMile: 12.5, toMile: 62.5 },
    { cause: "snow", risk: 2, fromMile: 62.5, toMile: 87.5 },
    { cause: "wind", risk: 1, fromMile: 112.5, toMile: 125 },
  ]);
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
  [2 / 3, 0],
  [2, 2],
  [2 + 2 / 3, 2],
])("after %d hours from 14:20, the forecast from 15:00 counts at hour %d", (hour, expected) => {
  expect(forecastHour(DEPARTURE, "2026-12-28T15:00:00Z", hour)).toBe(expected);
});

test("the fastest drive arrives first, and in a tie the better route counts", () => {
  const at = (arrivalHour: number) => ({ ...drive, arrivalHour });
  const drives = [at(9), at(7), at(7), at(8)];
  expect(fastestDrive(drives)).toBe(drives[1]);
});
