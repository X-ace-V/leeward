import { expect, test } from "vitest";

import { makeStraightRoute } from "../testTrips";
import { placeDots } from "./checkpointDots";
import { milesBetween, pixelsPerMile } from "./geometry";

const { checkpoints } = makeStraightRoute(Array(40).fill(0));
const dots = placeDots(checkpoints);

test("dots never come near each other or the cities", () => {
  const cities = [checkpoints[0]!, checkpoints.at(-1)!].map(({ lon, lat }) => [lon, lat] as const);
  for (const zoom of [3, 5, 7]) {
    const shown = dots.filter(({ minZoom }) => minZoom <= zoom).map(({ position }) => position);
    const places = [...shown, ...cities.map(([lon, lat]): [number, number] => [lon, lat])];
    places.forEach((place, index) => {
      for (const other of places.slice(index + 1)) {
        expect(milesBetween(place, other) * pixelsPerMile(40, zoom)).toBeGreaterThan(25.9);
      }
    });
  }
});

test("every checkpoint between the cities shows when the map is near enough", () => {
  expect(dots).toHaveLength(38);
  expect(Math.max(...dots.map(({ minZoom }) => minZoom))).toBeLessThan(8);
});
