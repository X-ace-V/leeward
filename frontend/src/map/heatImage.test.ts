import { expect, test } from "vitest";

import type { Risk } from "../api";
import { makeHeatPoint } from "../testTrips";
import { buildHeatGrid } from "./heatGrid";
import { heatPixels } from "./heatImage";

const grid = buildHeatGrid([makeHeatPoint(40, -100)], 60);

/** The colour in the middle of the image, where the only point is. */
function middlePixel(risk: Risk): number[] {
  const cell = Math.floor(grid.rows / 2) * grid.columns + Math.floor(grid.columns / 2);
  return [...heatPixels(grid, [risk]).slice(cell * 4, cell * 4 + 4)];
}

test.each<[Risk, number[]]>([
  [0, [0xf1, 0xdf, 0xd3, 255]],
  [2, [0xd1, 0x7a, 0x62, 255]],
  [4, [0x54, 0x12, 0x0b, 255]],
])("risk %i has exactly its colour in the legend", (risk, colour) => {
  expect(middlePixel(risk)).toEqual(colour);
});

test("the image is transparent away from the routes", () => {
  expect([...heatPixels(grid, [4]).slice(0, 4)]).toEqual([0, 0, 0, 0]);
});
