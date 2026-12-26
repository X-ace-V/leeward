import type { MapLibreMap } from "maplibre-gl";
import { expect, test, vi } from "vitest";

import { createArrivalRings } from "./arrivalRings";

const { addTo } = vi.hoisted(() => ({ addTo: vi.fn() }));
vi.mock("maplibre-gl", () => ({
  Marker: class {
    setLngLat = () => ({ addTo });
  },
}));

test.each([
  { wantsStillness: true, rings: 0 },
  { wantsStillness: false, rings: 1 },
])("opens $rings rings when less motion is $wantsStillness", ({ wantsStillness, rings }) => {
  addTo.mockClear();
  vi.stubGlobal("matchMedia", () => ({ matches: wantsStillness }));
  createArrivalRings({} as MapLibreMap).open([-95.9, 41.3]);
  expect(addTo).toHaveBeenCalledTimes(rings);
});
