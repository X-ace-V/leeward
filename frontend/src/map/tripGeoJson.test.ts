import { expect, test } from "vitest";

import { makeRoute } from "../testTrips";
import { routeLines, tripBounds } from "./tripGeoJson";

test("route lines put longitude first and know their route", () => {
  const { features } = routeLines([makeRoute(), makeRoute()]);

  expect(features.map(({ properties }) => properties.index)).toEqual([0, 1]);
  expect(features[0]!.geometry.coordinates).toEqual([
    [-104.98, 39.74],
    [-95.93, 41.26],
  ]);
});

test("the bounds hold every route", () => {
  const detour = makeRoute({ points: [[38.5, -100]] });
  expect(tripBounds([makeRoute(), detour])).toEqual([
    [-104.98, 38.5],
    [-95.93, 41.26],
  ]);
});
