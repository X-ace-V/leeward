import { expect, test } from "vitest";
import { smoothNoise } from "./noise";

test("noise meets itself after its period", () => {
  for (const y of [0.2, 3.7]) expect(smoothNoise(7.3, y, 7)).toBeCloseTo(smoothNoise(0.3, y, 7));
});
