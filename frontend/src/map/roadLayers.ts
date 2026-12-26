import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";

import { RISK_LEVELS, RISKS } from "../risk";

export const ROUTES = "routes";
export const ROAD = "road";
export const DOTS = "checkpoint-dots";

const PAPER = "#ffffff";
const OTHER_ROUTE = "#aaa69e";
/** The white edge, on both sides together. */
const EDGE_PX = 5;

const byRisk = <T>(valueOf: (level: (typeof RISK_LEVELS)[0]) => T) =>
  [
    "match",
    ["get", "risk"],
    ...RISKS.slice(1).flatMap((risk) => [risk, valueOf(RISK_LEVELS[risk])]),
    valueOf(RISK_LEVELS[0]),
  ] as unknown as ExpressionSpecification;

/** The quiet lines of all routes, the chosen road in the colours of its risk, and its dots. */
export function addRoadLayers(map: MapLibreMap) {
  // Lines go under the names on the map, so that it stays readable.
  const firstLabel = map.getStyle().layers.find(({ type }) => type === "symbol")?.id;
  const rounded = { "line-cap": "round", "line-join": "round" } as const;
  // Where two stretches meet, the worse one lies on top.
  const worstOnTop = { ...rounded, "line-sort-key": ["get", "risk"] as ExpressionSpecification };

  map.addLayer(
    {
      id: ROUTES,
      type: "line",
      source: ROUTES,
      layout: rounded,
      paint: { "line-color": OTHER_ROUTE, "line-width": 2.5 },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: "road-edge",
      type: "line",
      source: ROAD,
      layout: rounded,
      paint: { "line-color": PAPER, "line-width": byRisk(({ widthPx }) => widthPx + EDGE_PX) },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: ROAD,
      type: "line",
      source: ROAD,
      layout: worstOnTop,
      paint: {
        "line-color": byRisk(({ colour }) => colour),
        "line-width": byRisk(({ widthPx }) => widthPx),
      },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: "road-no-travel",
      type: "line",
      source: ROAD,
      filter: ["==", ["get", "risk"], 4],
      paint: { "line-color": PAPER, "line-width": 3, "line-dasharray": [2, 2] },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: DOTS,
      type: "circle",
      source: DOTS,
      filter: ["<=", ["get", "minZoom"], ["zoom"]],
      paint: { "circle-color": PAPER, "circle-radius": 1.8 },
    },
    firstLabel,
  );
}
