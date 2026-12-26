import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";

import type { Gaps, Side } from "./boxes";
import { CAUSE_FONT_PX, CAUSE_GAPS, CITY_FONT_PX, CITY_GAPS } from "./labels";
import { roundImage } from "./roundImage";

export const CITIES = "trip-cities";
export const CAUSES = "risk-causes";

const RING = "city-ring";

const INK = "#1d1c1a";
const PAPER = "#ffffff";

const bySide = ({ below, ...sides }: Record<Side, unknown>) =>
  [
    "match",
    ["get", "side"],
    ...Object.entries(sides).flat(),
    below,
  ] as unknown as ExpressionSpecification;

/** Places a text as boxBeside does. */
function besidePoint({ above, below, left, right, drop }: Gaps, fontPx: number) {
  const offset = (x: number, y: number) => ["literal", [x / fontPx, y / fontPx]];
  return {
    "text-anchor": bySide({ above: "bottom", below: "top", left: "right", right: "left" }),
    "text-offset": bySide({
      above: offset(0, -above),
      below: offset(0, below),
      left: offset(-left, drop),
      right: offset(right, drop),
    }),
  };
}

/**
 * The two cities of the trip, and what makes the chosen road risky. The names of the map make room
 * for both.
 */
export function addLabelLayers(map: MapLibreMap) {
  map.addLayer({
    id: CAUSES,
    type: "symbol",
    source: CAUSES,
    layout: {
      ...besidePoint(CAUSE_GAPS, CAUSE_FONT_PX),
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Regular"],
      "text-size": CAUSE_FONT_PX,
      "text-allow-overlap": true,
    },
    paint: { "text-color": INK, "text-halo-color": PAPER, "text-halo-width": 2 },
  });
  addCityLayer(map);
}

/**
 * The ring belongs to the name, so that the names of the map make
 * room for it too.
 */
function addCityLayer(map: MapLibreMap) {
  const { image, pixelRatio } = roundImage(15, PAPER, INK, 3);
  map.addImage(RING, image, { pixelRatio });
  map.addLayer({
    id: CITIES,
    type: "symbol",
    source: CITIES,
    layout: {
      ...besidePoint(CITY_GAPS, CITY_FONT_PX),
      "icon-image": RING,
      "icon-allow-overlap": true,
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Bold"],
      "text-size": CITY_FONT_PX,
      "text-allow-overlap": true,
    },
    paint: { "text-color": INK, "text-halo-color": PAPER, "text-halo-width": 2 },
  });
}
