import { expect, test } from "vitest";

import { makeRoute } from "../testTrips";
import type { Box, Pixel } from "./boxes";
import { placeCityName, placeTag, shortPlaceName, tagCandidates } from "./labels";

const frame: Box = { left: 0, right: 800, top: 0, bottom: 600 };
const city = { x: 400, y: 300 };
const roadTo = (x: number, y: number) => [city, { x: 400 + x, y: 300 + y }];

test.each<[string, Pixel[], string]>([
  ["east", roadTo(200, 0), "below"],
  ["north", roadTo(0, -200), "below"],
  ["south", roadTo(0, 200), "above"],
])("the name of a city stays clear of a road to the %s", (_, road, side) => {
  expect(placeCityName("Omaha", city, road, { frame, taken: [] }).side).toBe(side);
});

test("a name beside the edge of the map stays inside it", () => {
  const space = { frame, taken: [] };
  const { box } = placeCityName("Los Angeles", { x: 400, y: 595 }, roadTo(200, 0), space);
  expect(box.bottom).toBeLessThan(600);
});

test("a tag starts at the place farthest from the other routes", () => {
  const straight = makeRoute();
  const detour = makeRoute({ points: [straight.points[0]!, [38, -100], straight.points[1]!] });
  expect(tagCandidates([straight, detour])[1]![0]).toEqual([-100, 38]);
});

test("a tag covers neither names nor other roads, and moves on to the next place", () => {
  const candidates = [
    { position: [1, 1] as [number, number], pixel: { x: 300, y: 300 } },
    { position: [2, 2] as [number, number], pixel: { x: 300, y: 500 } },
  ];
  const place = (lines: Pixel[][], taken: Box[]) =>
    placeTag({ worst_risk: 3 }, 1, candidates, { frame, lines, taken })?.position;

  expect(place([], [])).toEqual([1, 1]);
  // A road that runs down past the first place, on every side of it.
  const bends = [100, 280, 320, 500].map((x) => [{ x, y: 200 }, { x, y: 400 }]);
  expect(place(bends, [])).toEqual([2, 2]);
  expect(place([], [{ left: 0, right: 800, top: 200, bottom: 400 }])).toEqual([2, 2]);
  expect(place([], [frame])).toBeUndefined();
});

test("a place is named without its state or address", () => {
  expect(shortPlaceName("Omaha, NE")).toBe("Omaha");
});
