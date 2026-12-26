import { expect, test } from "vitest";

import type { Camera } from "./camera";
import { WORLD_PX } from "./geometry";
import { presenceOf, spreadSpots } from "./weatherSpots";

const view = { left: 0, right: 1000, top: 0, bottom: 800 };
/** Looks at the same place from every zoom. */
function cameraAt(zoom: number): Camera {
  const pixelsPerRadian = (WORLD_PX * 2 ** zoom) / (2 * Math.PI);
  return { zoom, pixelsPerRadian, origin: { x: 500 + 1.7 * pixelsPerRadian, y: 400 + 0.8 * pixelsPerRadian } };
}
const visibleAt = (zoom: number) =>
  spreadSpots(cameraAt(zoom), view).filter((spot) => presenceOf(spot, zoom) > 0);
const placeOf = ({ x, y }: { x: number; y: number }) => `${x} ${y}`;

test("there are about as many spots on the screen at every zoom", () => {
  const counts = [4, 4.4, 4.8, 5, 6.5, 9.9].map((zoom) => visibleAt(zoom).length);
  expect(Math.min(...counts)).toBeGreaterThan(1000);
  expect(Math.max(...counts)).toBeLessThan(2400);
});

test("zooming in only adds spots, also from one level to the next", () => {
  for (const [far, near] of [[4.3, 4.9], [4.99, 5.01], [5.5, 7.2]] as const) {
    // From far away more land is in view, so only the middle can be compared.
    const reach = 350 / cameraAt(near).pixelsPerRadian;
    const inBoth = visibleAt(far).filter(({ x, y }) => Math.abs(x + 1.7) < reach && Math.abs(y - 0.8) < reach);
    const after = new Set(visibleAt(near).map(placeOf));

    expect(inBoth.length).toBeGreaterThan(10);
    expect(inBoth.filter((spot) => !after.has(placeOf(spot)))).toEqual([]);
  }
});
