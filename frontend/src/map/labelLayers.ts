import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";

import { RISK_LEVELS, RISKS } from "../risk";
import type { Gaps, Side } from "./boxes";
import { CITY_FONT_PX, CITY_GAPS, TAG_GAPS, TAG_HEIGHT_PX } from "./labels";
import { roundImage } from "./roundImage";

export const TAGS = "route-tags";
export const CITIES = "trip-cities";

const PILL = "tag-pill";
const TAG_FONT_PX = 13;
/** How far the pill reaches beyond its text. */
const PILL_END_PX = TAG_HEIGHT_PX / 2;
const PILL_EDGE_PX = 5;
const DOT_PX = 8;

const INK = "#1d1c1a";
const QUIET_INK = "#66635d";
const PAPER = "#ffffff";
const HAIRLINE = "#dedbd5";

const dotImage = (risk: number) => `risk-dot-${risk}`;

/** For example "Route 2 • Severe", or only the name when the worst risk is Low. */
const tagText = [
  "match",
  ["get", "worstRisk"],
  ...RISKS.slice(1).flatMap((risk) => {
    const dot = ["image", dotImage(risk)];
    const { name } = RISK_LEVELS[risk];
    const middle = { "vertical-align": "center" };
    return [
      risk,
      ["format", ["get", "name"], {}, "  ", {}, dot, middle, "  ", {}, name, {}],
    ];
  }),
  ["format", ["get", "name"], {}],
] as unknown as ExpressionSpecification;

const bySide = (middle: unknown, sides: Record<Exclude<Side, "middle">, unknown>) =>
  [
    "match",
    ["get", "side"],
    ...Object.entries(sides).flat(),
    middle,
  ] as unknown as ExpressionSpecification;

/** Places a text as boxBeside does. Its background reaches beyond it on each side. */
function besidePoint({ above, below, left, right, drop }: Gaps, fontPx: number, endPx = 0, edgePx = 0) {
  const offset = (x: number, y: number) => ["literal", [x / fontPx, y / fontPx]];
  return {
    "text-anchor": bySide("center", { above: "bottom", below: "top", left: "right", right: "left" }),
    "text-offset": bySide(offset(0, 0), {
      above: offset(0, -above - edgePx),
      below: offset(0, below + edgePx),
      left: offset(-left - endPx, drop),
      right: offset(right + endPx, drop),
    }),
  };
}

/** Our own placing keeps these labels apart. The names of the map make room for them. */
export function addLabelLayers(map: MapLibreMap) {
  const pill = roundImage(TAG_HEIGHT_PX, PAPER, HAIRLINE, 1);
  const { width, height } = pill.image;
  const middle: [number, number] = [height / 2, width - height / 2];
  map.addImage(PILL, pill.image, {
    pixelRatio: pill.pixelRatio,
    stretchX: [middle],
    stretchY: [middle],
    content: [middle[0], PILL_EDGE_PX * 2, middle[1], height - PILL_EDGE_PX * 2],
  });
  for (const risk of RISKS) {
    const { image, pixelRatio } = roundImage(DOT_PX, RISK_LEVELS[risk].colour);
    map.addImage(dotImage(risk), image, { pixelRatio });
  }

  map.addLayer({
    id: TAGS,
    type: "symbol",
    source: TAGS,
    layout: {
      ...besidePoint(TAG_GAPS, TAG_FONT_PX, PILL_END_PX, PILL_EDGE_PX),
      "text-field": tagText,
      "text-font": ["Noto Sans Regular"],
      "text-size": TAG_FONT_PX,
      "text-max-width": 100,
      "text-allow-overlap": true,
      "icon-image": PILL,
      "icon-text-fit": "both",
      "icon-allow-overlap": true,
    },
    paint: { "text-color": QUIET_INK },
  });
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
