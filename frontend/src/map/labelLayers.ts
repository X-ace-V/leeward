import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";

import type { Gaps, Side } from "./boxes";
import { CITY_FONT_PX, CITY_GAPS } from "./labels";

export const CITIES = "trip-cities";

const INK = "#1d1c1a";
const PAPER = "#ffffff";

const bySide = (middle: unknown, sides: Record<Exclude<Side, "middle">, unknown>) =>
  [
    "match",
    ["get", "side"],
    ...Object.entries(sides).flat(),
    middle,
  ] as unknown as ExpressionSpecification;

/** Places a text as boxBeside does. */
function besidePoint({ above, below, left, right, drop }: Gaps, fontPx: number) {
  const offset = (x: number, y: number) => ["literal", [x / fontPx, y / fontPx]];
  return {
    "text-anchor": bySide("center", { above: "bottom", below: "top", left: "right", right: "left" }),
    "text-offset": bySide(offset(0, 0), {
      above: offset(0, -above),
      below: offset(0, below),
      left: offset(-left, drop),
      right: offset(right, drop),
    }),
  };
}

/** The names of the map make room for these. */
export function addLabelLayers(map: MapLibreMap) {
  map.addLayer({
    id: "trip-city-rings",
    type: "circle",
    source: CITIES,
    paint: {
      "circle-radius": 6,
      "circle-color": PAPER,
      "circle-stroke-width": 3,
      "circle-stroke-color": INK,
    },
  });
  map.addLayer({
    id: CITIES,
    type: "symbol",
    source: CITIES,
    layout: {
      ...besidePoint(CITY_GAPS, CITY_FONT_PX),
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Bold"],
      "text-size": CITY_FONT_PX,
      "text-allow-overlap": true,
    },
    paint: { "text-color": INK, "text-halo-color": PAPER, "text-halo-width": 2 },
  });
}
