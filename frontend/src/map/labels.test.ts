import { expect, test } from "vitest";

import type { Box, Pixel } from "./boxes";
import { placeCityName, shortPlaceName } from "./labels";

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

test("a place is named without its state or address", () => {
  expect(shortPlaceName("Omaha, NE")).toBe("Omaha");
});
