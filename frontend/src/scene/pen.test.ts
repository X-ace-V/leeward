import { expect, test } from "vitest";
import { drawPenLine, drawRing } from "./pen";

/** Notes where each letter lands and how far it is turned. */
function recorder() {
  const drawn: { letter: string; x: number; y: number; angle: number }[] = [];
  let [x, y, angle] = [0, 0, 0];
  const identity = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const context = {
    measureText: () => ({ width: 60 }),
    save: () => {},
    restore: () => {},
    getTransform: () => identity,
    setTransform: (a: number, b: number, _c: number, _d: number, right: number, down: number) => ([x, y, angle] = [right, down, Math.atan2(b, a)]),
    fillText: (letter: string) => drawn.push({ letter, x, y, angle }),
  };
  return { drawn, context: context as unknown as CanvasRenderingContext2D };
}

test("a ring puts its letters evenly on the circle, with their feet towards the middle", () => {
  const { drawn, context } = recorder();
  drawRing(context, "ab", { radius: 10, count: 8, nib: 2, inkAt: () => 1 });
  expect(drawn.map(({ letter }) => letter).join("")).toBe("abababab");
  drawn.forEach(({ x, y, angle }, place) => {
    expect(Math.hypot(x, y)).toBeCloseTo(10);
    expect(Math.cos(angle - (place * Math.PI) / 4 - Math.PI / 2)).toBeCloseTo(1);
    // The letter's own "down" points at the middle.
    expect(-Math.sin(angle) * 10 + x).toBeCloseTo(0);
    expect(Math.cos(angle) * 10 + y).toBeCloseTo(0);
  });
});

test("a pen line spreads its letters evenly, also over points at uneven distances", () => {
  const { drawn, context } = recorder();
  drawPenLine(context, [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 60 }], { nib: 5, inkAt: () => 1 });
  expect(drawn).toHaveLength(20);
  expect(drawn[0]).toMatchObject({ x: 2.25, y: 0, angle: 0 });
  expect(drawn.at(-1)!.y).toBeCloseTo(57.75);
  expect(drawn.at(-1)!.angle).toBeCloseTo(Math.PI / 2);
});
