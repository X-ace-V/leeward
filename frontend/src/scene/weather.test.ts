import { expect, test } from "vitest";
import { weatherAt } from "./weather";

test("the sky is never empty and the cycle closes without a jump", () => {
  for (let time = 0; time < 60; time++) {
    const { wind, rain, snow } = weatherAt(time);
    expect(Math.max(wind, rain, snow)).toBeGreaterThan(0.3);
  }
  expect(weatherAt(60).wind).toBeCloseTo(weatherAt(0).wind);
});
