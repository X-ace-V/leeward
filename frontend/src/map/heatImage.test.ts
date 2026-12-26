import { expect, test } from "vitest";

import { makeHeatPoint } from "../testTrips";
import { buildHeatGrid } from "./heatGrid";
import { heatPixels } from "./heatImage";

const grid = buildHeatGrid([makeHeatPoint(40, -100)], 60);

/** The colour in the middle of the image, where the only point is. */
function middlePixel(risk: number): number[] {
  const cell = Math.floor(grid.rows / 2) * grid.columns + Math.floor(grid.columns / 2);
  return [...heatPixels(grid, [risk]).slice(cell * 4, cell * 4 + 4)];
}

test.each([
  [1, [0xe2, 0xab, 0x55]],
  [2, [0xcf, 0x6f, 0x42]],
  [4, [0x4d, 0x1a, 0x2e]],
])("risk %i has its colour in the legend", (risk, colour) => {
  expect(middlePixel(risk).slice(0, 3)).toEqual(colour);
});

test("nothing shows at Low, and more with every level, but never as much as the road", () => {
  const opacities = [0, 0.5, 1, 2, 3, 4].map((risk) => middlePixel(risk)[3]!);
  expect(opacities[0]).toBe(0);
  expect(opacities).toEqual([...new Set(opacities)].sort((a, b) => a - b));
  expect(opacities.at(-1)).toBeLessThan(150);
});

test("the image is transparent away from the routes", () => {
  expect([...heatPixels(grid, [4]).slice(0, 4)]).toEqual([0, 0, 0, 0]);
});
