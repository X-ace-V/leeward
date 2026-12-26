import { expect, test } from "vitest";

import { lineUpTrucks, quietTruckOpacity } from "./convoy";

const at = (x: number) => ({ x, y: 100 });

test("trucks in the same place go side by side, and the chosen one keeps its place", () => {
  const [first, chosen, third] = lineUpTrucks([at(50), at(50), at(50)], 1, 60, false);
  expect(chosen).toEqual({ x: 50, y: 100, behind: 0 });
  expect(first!.behind).toBe(1);
  expect(third!.behind).toBe(2);
  expect(first!.x).toBeLessThan(50);
  expect(third!.y).toBeLessThan(first!.y);
});

test("they part smoothly, and far apart each stands on its own road", () => {
  let before = 1;
  for (let distance = 0; distance <= 90; distance++) {
    const { behind } = lineUpTrucks([at(0), at(distance)], 0, 60, false)[1]!;
    expect(before - behind).toBeGreaterThanOrEqual(0);
    expect(before - behind).toBeLessThan(0.05);
    before = behind;
  }
  expect(before).toBe(0);
});

test("on the way west, behind is to the right", () => {
  expect(lineUpTrucks([at(50), at(50)], 0, 60, true)[1]!.x).toBeGreaterThan(50);
});

test("a quiet truck fades into the town, and one behind another joins after the start", () => {
  const alone = { x: 0, y: 0, behind: 0 };
  expect(quietTruckOpacity(alone, 0, 9, 10)).toBe(1);
  expect(quietTruckOpacity(alone, 9, 9, 10)).toBe(0);
  expect(quietTruckOpacity({ ...alone, behind: 1 }, 0, 9, 10)).toBe(0);
  expect(quietTruckOpacity({ ...alone, behind: 1 }, 0.2, 9, 10)).toBe(1);
});
