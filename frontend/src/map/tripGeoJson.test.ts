import { expect, test } from "vitest";

import { makeCheckpoint, makeRoute } from "../testTrips";
import { checkpointDots, routeLines, tripBounds, tripEnds } from "./tripGeoJson";

test("route lines put longitude first and know their route", () => {
  const { features } = routeLines([makeRoute(), makeRoute()]);

  expect(features.map(({ properties }) => properties.index)).toEqual([0, 1]);
  expect(features[0]!.geometry.coordinates).toEqual([
    [-104.98, 39.74],
    [-95.93, 41.26],
  ]);
});

test("checkpoint dots carry their risk and place in the list", () => {
  const { features } = checkpointDots([makeCheckpoint(), makeCheckpoint({ risk: 3 })]);

  expect(features[1]).toEqual({
    type: "Feature",
    properties: { index: 1, risk: 3 },
    geometry: { type: "Point", coordinates: [-104.98, 39.74] },
  });
});

test("the trip's ends are labelled", () => {
  const { features } = tripEnds(makeRoute());

  expect(features.map(({ properties, geometry }) => [properties.label, geometry.coordinates])).toEqual(
    [
      ["Start", [-104.98, 39.74]],
      ["End", [-95.93, 41.26]],
    ],
  );
});

test("the bounds hold every route", () => {
  const detour = makeRoute({ points: [[38.5, -100]] });
  expect(tripBounds([makeRoute(), detour])).toEqual([
    [-104.98, 38.5],
    [-95.93, 41.26],
  ]);
});
