import { expect, test } from "vitest";

import { makeRoute, makeStraightRoute } from "../testTrips";
import { planDrive } from "./drive";
import { checkpointDots, riskyStretches, roadStretches, routeLines, tripBounds } from "./tripGeoJson";

test("route lines put longitude first and know their route", () => {
  const { features } = routeLines([makeRoute(), makeRoute()]);

  expect(features.map(({ properties }) => properties.index)).toEqual([0, 1]);
  expect(features[0]!.geometry.coordinates).toEqual([
    [-104.98, 39.74],
    [-95.93, 41.26],
  ]);
});

test("the stretches of the road carry their risk", () => {
  const { features } = roadStretches(planDrive(makeStraightRoute([0, 3])));

  expect(features.map(({ properties }) => properties.risk)).toEqual([0, 3]);
  expect(features[0]!.geometry.coordinates.at(-1)).toEqual(features[1]!.geometry.coordinates[0]);
});

test("the other roads show only where there is risk", () => {
  const drives = [makeStraightRoute([0, 3]), makeStraightRoute([0, 0])].map(planDrive);
  expect(riskyStretches(drives).features.map(({ properties }) => properties.risk)).toEqual([3]);
});

test("shows more checkpoints with each step closer, and leaves the cities out", () => {
  const { features } = checkpointDots(planDrive(makeStraightRoute([0, 0, 0, 0, 0])));
  const [first, second, third] = features.map(({ properties }) => properties.fromZoom);

  expect(features).toHaveLength(3);
  expect(first).toBeCloseTo(third!);
  expect(second).toBeCloseTo(first! - 1);
});

test("a checkpoint beside the thinned line still shows on it", () => {
  const route = makeStraightRoute([0, 0, 0]);
  route.checkpoints[1]!.lat += 0.01;
  const [dot] = checkpointDots(planDrive(route)).features;
  expect(dot!.geometry.coordinates[1]).toBeCloseTo(40);
});

test("the bounds hold every route", () => {
  const detour = makeRoute({ points: [[38.5, -100]] });
  expect(tripBounds([makeRoute(), detour])).toEqual([
    [-104.98, 38.5],
    [-95.93, 41.26],
  ]);
});
