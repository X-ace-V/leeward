import { expect, test } from "vitest";

import type { Box, Pixel } from "./boxes";
import { placeCause, placeCityName, type RoadsOnScreen, shortPlaceName } from "./labels";

const frame: Box = { left: 0, right: 800, top: 0, bottom: 600 };
const city = { x: 400, y: 300 };
const drivenRoad = (road: Pixel[]): RoadsOnScreen => ({ chosen: road, all: [road], truck: road });
const roadTo = (x: number, y: number) => [city, { x: 400 + x, y: 300 + y }];

test.each<[string, Pixel[], string]>([
  ["east", roadTo(200, 0), "below"],
  ["north", roadTo(0, -200), "below"],
  ["south", roadTo(0, 200), "above"],
])("the name of a city stays clear of a road to the %s", (_, road, side) => {
  expect(placeCityName("Omaha", city, drivenRoad(road), { frame, taken: [] }).side).toBe(side);
});

test("a name beside the edge of the map stays inside it", () => {
  const space = { frame, taken: [] };
  const { box } = placeCityName("Los Angeles", { x: 400, y: 595 }, drivenRoad(roadTo(200, 0)), space);
  expect(box.bottom).toBeLessThan(600);
});

test("a name stays clear of the truck, also when another road is chosen", () => {
  const roads = { ...drivenRoad(roadTo(200, 0)), truck: roadTo(0, 200) };
  expect(placeCityName("Omaha", city, roads, { frame, taken: [] }).side).toBe("above");
});

test("where the truck cannot be avoided, a name at least stays off the road", () => {
  const roads = { ...drivenRoad(roadTo(200, 0)), truck: [{ x: 400, y: 0 }, city, { x: 400, y: 600 }] };
  const besideTheCity = [300, 450].map((left) => ({ left, right: left + 50, top: 0, bottom: 600 }));
  const space = { frame, taken: besideTheCity };
  expect(placeCityName("Los Angeles", city, roads, space).side).toBe("below");
});

const straight = [{ x: 100, y: 300 }, { x: 700, y: 300 }];
const places = [{ x: 400, y: 300 }, { x: 200, y: 300 }];

test("a cause stands below its road, away from the truck", () => {
  const placed = placeCause("Snow", places, drivenRoad(straight), { frame, taken: [] });
  expect(placed).toMatchObject({ index: 0, side: "below" });
});

test("a cause moves along its road when something else is in the way", () => {
  const taken = [{ left: 350, right: 450, top: 200, bottom: 400 }];
  expect(placeCause("Snow", places, drivenRoad(straight), { frame, taken })?.index).toBe(1);
});

test("beside a road that climbs, a cause stays although the truck passes it", () => {
  const climbing = drivenRoad([{ x: 400, y: 100 }, { x: 400, y: 500 }]);
  expect(placeCause("Strong wind", [city], climbing, { frame, taken: [] })?.side).toBe("right");
});

test("a cause covers no other road, and is left out where there is no room", () => {
  const [above, below] = [-22, 22].map((shift) => straight.map(({ x, y }) => ({ x, y: y + shift })));
  const roads = { ...drivenRoad(straight), all: [straight, above!, below!] };
  expect(placeCause("Snow", places, roads, { frame, taken: [] })).toBeUndefined();
});

test("a place is named without its state or address", () => {
  expect(shortPlaceName("Omaha, NE")).toBe("Omaha");
});
