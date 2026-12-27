import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";

import { RISK_LEVELS, RISKS } from "../risk";

export const ROUTES = "routes";
export const ROAD = "road";
export const ROUTE_RISKS = "route-risks";
export const CHECKPOINTS = "checkpoints";

const PAPER = "#ffffff";
export const OTHER_ROUTE = "#918d85";
/** The white edge, on both sides together. */
const EDGE_PX = 5;
export const OTHER_ROUTE_PX = 2.5;
const OTHER_RISK_PX = 3;

const byRisk = <T>(valueOf: (level: (typeof RISK_LEVELS)[0]) => T) =>
  [
    "match",
    ["get", "risk"],
    ...RISKS.slice(1).flatMap((risk) => [risk, valueOf(RISK_LEVELS[risk])]),
    valueOf(RISK_LEVELS[0]),
  ] as unknown as ExpressionSpecification;

/** All routes as thin lines, and the chosen road as a thick one with its checkpoints, coloured by risk. */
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
      paint: { "line-color": OTHER_ROUTE, "line-width": OTHER_ROUTE_PX },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: ROUTE_RISKS,
      type: "line",
      source: ROUTE_RISKS,
      layout: worstOnTop,
      paint: {
        "line-color": byRisk(({ colour }) => colour),
        "line-width": OTHER_RISK_PX,
        "line-opacity": 0.8,
      },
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
      id: CHECKPOINTS,
      type: "circle",
      source: CHECKPOINTS,
      filter: [">=", ["zoom"], ["get", "fromZoom"]],
      paint: {
        "circle-radius": 2.5,
        "circle-color": PAPER,
        "circle-stroke-width": 1.5,
        "circle-stroke-color": RISK_LEVELS[0].colour,
      },
    },
    firstLabel,
  );
}
