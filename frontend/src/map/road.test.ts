import { expect, test } from "vitest";

import { makeCheckpoint, makeRoute, makeStraightRoute } from "../testTrips";
import { measureRoad, nearestOnRoad, pointAtMile, roadBetween } from "./road";

const road = measureRoad(makeStraightRoute([0, 0, 0]));

test("finds the place at a mile, held at both ends", () => {
  expect(pointAtMile(road, 12.5)[0]).toBeCloseTo(-99.75);
  expect(pointAtMile(road, -5)).toEqual([-100, 40]);
  expect(pointAtMile(road, 999)).toEqual([-99, 40]);
});

test("cuts out a part of the road, with its bends", () => {
  expect(roadBetween(road, 12.5, 37.5).map(([lon]) => lon)).toEqual([-99.75, -99.5, -99.25]);
});

test("finds the mile nearest to a point beside the road", () => {
  const { mile, milesAway } = nearestOnRoad(road, [-99.75, 40.1]);
  expect(mile).toBeCloseTo(12.5);
  expect(milesAway).toBeCloseTo(6.9, 1);
});

test("a checkpoint's place has the checkpoint's mile, also where the line was thinned", () => {
  // The line is 1 degree long. Its first half was winding, so it holds more than half the miles.
  const winding = makeRoute({
    distance_miles: 1000,
    points: [
      [40, -100],
      [40, -99.8],
      [40, -99],
    ],
    checkpoints: [
      makeCheckpoint({ lat: 40, lon: -100, mile: 0 }),
      makeCheckpoint({ lat: 40, lon: -99.8, mile: 206 }),
      makeCheckpoint({ lat: 40, lon: -99, mile: 1000 }),
    ],
  });
  expect(pointAtMile(measureRoad(winding), 206)[0]).toBeCloseTo(-99.8, 5);
});
