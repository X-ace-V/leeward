import { expect, test } from "vitest";
import { type Sky, exposureAt } from "./sky";
import { createStrand } from "./wind";

const sky: Sky = {
  width: 1440, floor: 298, left: 240, right: 1104, roof: 100, small: false,
  hull: [{ left: 240, top: 100, right: 890, bottom: 304 }, { left: 890, top: 165, right: 1104, bottom: 304 }],
};

test("no weather reaches the truck or the air close to it", () => {
  for (const { left, top, right, bottom } of sky.hull) {
    for (let x = left - 2; x <= right + 2; x += 8) {
      for (let y = top - 2; y <= bottom; y += 5) expect(exposureAt({ x, y }, sky)).toBe(0);
    }
  }
  expect(exposureAt({ x: 60, y: 60 }, sky)).toBeGreaterThan(0.9);
  // Over the bonnet the weather comes lower than over the roof.
  expect(exposureAt({ x: 1000, y: 120 }, sky)).toBeGreaterThan(0.9);
});

test("weather fades before it reaches the road and the top of the page", () => {
  expect(exposureAt({ x: 60, y: sky.floor }, sky)).toBe(0);
  expect(exposureAt({ x: 60, y: 0 }, sky)).toBe(0);
});

test("lines of wind run without a corner and stay in the open sky, also in their curls", () => {
  for (let gust = 0; gust < 60; gust++) {
    for (const line of [0, 1, 2]) {
      const { path } = createStrand(gust, line, sky);
      path.slice(1).forEach(({ x, y, angle }, index) => {
        const from = path[index]!;
        expect(Math.hypot(x - from.x, y - from.y)).toBeLessThan(4);
        expect(Math.abs(angle - from.angle)).toBeLessThan(0.5);
        expect(y).toBeGreaterThan(4);
        if (x > sky.left && x < 890) expect(y).toBeLessThan(sky.roof);
      });
    }
  }
});
