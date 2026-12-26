import { beforeEach, expect, test, vi } from "vitest";

import { createTruckPainter, type TruckLook } from "./truckPainter";

const look: TruckLook = {
  widthPx: 60,
  weather: { wind_mph: 40, rain_in_hr: 0, snow_in_hr: 1.5 },
  progress: 0.4,
  roofSnow: 1,
  headsWest: false,
  weatherSeconds: 5,
};

beforeEach(() => {
  vi.stubGlobal("Path2D", class { constructor(public shape: string) {} });
});

/** Everything that painting one truck tells the canvas. */
function paint(changes: Partial<TruckLook> = {}) {
  const calls: string[] = [];
  const state: Record<string, unknown> = { globalAlpha: 1 };
  const context = new Proxy(state, {
    get: (_, name: string) =>
      name in state ? state[name] : (...values: unknown[]) => calls.push(`${name} ${JSON.stringify(values)}`),
  });
  createTruckPainter(context as unknown as CanvasRenderingContext2D)(100, 50, { ...look, ...changes });
  return calls;
}

const count = (calls: string[], name: string) => calls.filter((call) => call.startsWith(name)).length;

test("the same moment always looks the same, so the time can run backwards", () => {
  expect(paint()).toEqual(paint());
  expect(paint({ weatherSeconds: 5.1 })).not.toEqual(paint());
});

test("leaves the canvas as it was", () => {
  const calls = paint();
  expect(count(calls, "save")).toBe(count(calls, "restore"));
});

test("without weather it paints only the truck", () => {
  const weather = { wind_mph: 5, rain_in_hr: 0, snow_in_hr: 0 };
  const calm = paint({ weather, roofSnow: 0 });
  expect(calm).toEqual(paint({ weather, roofSnow: 0, weatherSeconds: 9 }));
  expect(count(calm, "lineTo")).toBe(0);
});

test("is mirrored on the way west", () => {
  expect(paint({ headsWest: true })).toContain(`scale [${-60 / 56},${60 / 56}]`);
});
