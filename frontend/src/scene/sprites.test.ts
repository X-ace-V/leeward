import { expect, test } from "vitest";
import { eachPlace } from "./sprites";

test("an endless strip covers the screen without gaps at any distance, also after a wrap", () => {
  for (const travelled of [0, 1, 499.5, 500, 12345.6]) {
    const starts: number[] = [];
    eachPlace(500, travelled, 1440, 500, (_, x) => starts.push(x));
    expect(starts[0]).toBeLessThanOrEqual(0);
    expect(starts.at(-1)! + 500).toBeGreaterThanOrEqual(1440);
    starts.slice(1).forEach((x, index) => expect(x - starts[index]!).toBeCloseTo(500));
  }
});

test("what stands beside the road keeps its number while it moves", () => {
  const placesAt = (travelled: number) => {
    const places = new Map<number, number>();
    eachPlace(40, travelled, 400, 40, (place, x) => places.set(place, x));
    return places;
  };
  const later = placesAt(1015);
  for (const [place, x] of placesAt(1010)) if (later.has(place)) expect(later.get(place)).toBeCloseTo(x - 5);
});
