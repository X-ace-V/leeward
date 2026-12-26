import type { ExpressionSpecification, GeoJSONSource, MapLibreMap } from "maplibre-gl";

import { RISK_LEVELS, RISKS } from "../risk";
import { type GlowPiece, glowLines } from "./glow";
import { collect } from "./tripGeoJson";

const GLOW = "glow";
/** The land behind the map, as in map.css. */
const LAND = "#fbfaf8";
/**
 * Lines on top of each other, from wide and faint to narrow and dense, look like one soft glow. Their
 * colours are solid, as clear ones would add up where two pieces or two roads meet.
 */
const RINGS = [
  { widthPx: 40, share: 0.08 },
  { widthPx: 35, share: 0.16 },
  { widthPx: 30, share: 0.24 },
  { widthPx: 25, share: 0.31 },
  { widthPx: 20, share: 0.38 },
];
const BLUR_PX = 5;
/** The roads lie closer together on a small screen. */
const SMALL_SCREEN_SHARE = 0.7;

/** Adds the glow along the roads, empty until setGlow and lightGlow fill it. */
export function addGlowLayers(map: MapLibreMap) {
  map.addSource(GLOW, { type: "geojson", data: collect([]) });
  // It covers land and water, but roads and borders stay visible on top.
  const firstLine = map.getStyle().layers.find(({ type }) => type === "line")?.id;
  const scale = matchMedia("(max-width: 799px)").matches ? SMALL_SCREEN_SHARE : 1;
  for (const { widthPx, share } of RINGS) {
    map.addLayer(
      {
        id: `${GLOW}-${widthPx}`,
        type: "line",
        source: GLOW,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": widthPx * scale,
          "line-blur": BLUR_PX * scale,
          "line-color": colourByRisk(share),
        },
      },
      firstLine,
    );
  }
}

/** Puts the pieces on the map, all of them dark. */
export function setGlow(map: MapLibreMap, pieces: GlowPiece[]) {
  map.removeFeatureState({ source: GLOW });
  map.getSource<GeoJSONSource>(GLOW)!.setData(glowLines(pieces));
}

/** Fades the glow in or out. */
export function setGlowVisible(map: MapLibreMap, isVisible: boolean) {
  for (const { widthPx } of RINGS) map.setPaintProperty(`${GLOW}-${widthPx}`, "line-opacity", isVisible ? 1 : 0);
}

/** Gives each piece the colour of its risk at an hour of the forecast. */
export function lightGlow(
  map: MapLibreMap,
  pieces: GlowPiece[],
  hour: number,
  hourBefore: number | undefined,
) {
  pieces.forEach(({ risks }, id) => {
    const risk = risks[hour]!;
    // Every change costs time, and most of the weather stays as it is.
    if (risk !== (hourBefore === undefined ? 0 : risks[hourBefore])) map.setFeatureState({ source: GLOW, id }, { risk });
  });
}

/** A mix of the land and the colour of the risk. Low shows nothing. */
const colourByRisk = (share: number) =>
  [
    "match",
    ["number", ["feature-state", "risk"], 0],
    ...RISKS.slice(1).flatMap((risk) => [
      risk,
      ["interpolate", ["linear"], ["literal", share], 0, LAND, 1, RISK_LEVELS[risk].colour],
    ]),
    "transparent",
  ] as unknown as ExpressionSpecification;
