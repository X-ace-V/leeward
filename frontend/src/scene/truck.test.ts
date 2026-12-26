import { expect, test } from "vitest";
import { dipAt } from "./truck";

test("the body dips at a bump and comes to rest before the next", () => {
  const dips = Array.from({ length: 4200 }, (_, distance) => dipAt(distance));
  expect(Math.max(...dips)).toBeGreaterThan(1);
  expect(Math.max(...dips)).toBeLessThan(2.5);
  expect(dips.filter((dip) => Math.abs(dip) < 0.05).length).toBeGreaterThan(2000);
  dips.slice(1).forEach((dip, index) => expect(Math.abs(dip - dips[index]!)).toBeLessThan(0.6));
});
