import { expect, test } from "vitest";
import { logotypeAt } from "./logotype";

const cornersOf = (path: string) =>
  [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));

test("the word is as wide as asked, stands on its foot and keeps to its panel", () => {
  const { panel, word, edges } = logotypeAt(-394, 86, 368);
  const letters = cornersOf(edges);
  const xs = letters.map(({ x }) => x);
  expect(Math.min(...xs)).toBeCloseTo(-394);
  expect(Math.max(...xs)).toBeCloseTo(-26, 0);
  expect(Math.min(...letters.map(({ y }) => y))).toBe(86);

  const [foot, top, , right] = cornersOf(panel) as [Point, Point, Point, Point];
  const lean = (top.x - foot.x) / (top.y - foot.y);
  for (const { x, y } of cornersOf(word)) {
    expect(y).toBeGreaterThan(foot.y);
    expect(y).toBeLessThan(top.y);
    expect(x).toBeGreaterThan(foot.x + lean * (y - foot.y));
    expect(x).toBeLessThan(right.x + lean * (y - foot.y));
  }
});

type Point = { x: number; y: number };
