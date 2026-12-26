import type {
  ExpressionSpecification,
  FilterSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
} from "maplibre-gl";

import type { Route, Trip } from "../api";
import { RISK_LEVELS, RISKS } from "../risk";
import { addHeatLayer, setHeatVisible } from "./heatLayer";
import { checkpointDots, collect, routeLines, tripEnds } from "./tripGeoJson";

export const ROUTES = "routes";
export const CHECKPOINTS = "checkpoints";
const CHECKPOINT_OUTLINES = "checkpoint-outlines";
const SELECTED_ROUTE = "selected-route";
const TRIP_ENDS = "trip-ends";

const INK = "#1d1c1a";
const PAPER = "#ffffff";
const UNSELECTED = "#8a867e";

const riskColour = [
  "match",
  ["get", "risk"],
  ...RISKS.flatMap((risk) => [risk, RISK_LEVELS[risk].colour]),
  PAPER,
] as unknown as ExpressionSpecification;

/** Adds the trip's layers, empty until they are given something to show. */
export function addTripLayers(map: MapLibreMap) {
  addHeatLayer(map);
  for (const id of [ROUTES, CHECKPOINTS, TRIP_ENDS]) {
    map.addSource(id, { type: "geojson", data: collect([]) });
  }

  // Lines go under the place names, so the map stays readable.
  const firstLabel = map.getStyle().layers.find(({ type }) => type === "symbol")?.id;
  const rounded = { "line-cap": "round", "line-join": "round" } as const;
  map.addLayer(
    {
      id: ROUTES,
      type: "line",
      source: ROUTES,
      layout: rounded,
      paint: { "line-color": UNSELECTED, "line-width": 3 },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: SELECTED_ROUTE,
      type: "line",
      source: ROUTES,
      filter: isRoute(0),
      layout: rounded,
      paint: { "line-color": INK, "line-width": 5 },
    },
    firstLabel,
  );
  // One layer below the dots, so that dots which overlap share an outline that hides no colours.
  map.addLayer({
    id: CHECKPOINT_OUTLINES,
    type: "circle",
    source: CHECKPOINTS,
    paint: {
      "circle-color": INK,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 5.25, 8, 9.25],
    },
  });
  map.addLayer({
    id: CHECKPOINTS,
    type: "circle",
    source: CHECKPOINTS,
    // Where dots overlap, the worst one stays visible.
    layout: { "circle-sort-key": ["get", "risk"] },
    paint: {
      "circle-color": riskColour,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 4, 8, 8],
    },
  });
  map.addLayer({
    id: TRIP_ENDS,
    type: "symbol",
    source: TRIP_ENDS,
    layout: {
      "text-field": ["get", "label"],
      "text-font": ["Noto Sans Bold"],
      "text-size": 14,
      "text-offset": [0, -1.25],
      "text-allow-overlap": true,
    },
    paint: { "text-color": INK, "text-halo-color": PAPER, "text-halo-width": 2 },
  });
}

export function showTrip(map: MapLibreMap, trip: Trip | null) {
  const routes = trip?.routes ?? [];
  setHeatVisible(map, trip !== null);
  source(map, ROUTES).setData(routeLines(routes));
  source(map, TRIP_ENDS).setData(routes[0] ? tripEnds(routes[0]) : collect([]));
}

export function showSelectedRoute(map: MapLibreMap, route: Route | undefined, index: number) {
  map.setFilter(SELECTED_ROUTE, isRoute(index));
  source(map, CHECKPOINTS).setData(checkpointDots(route?.checkpoints ?? []));
}

const isRoute = (index: number): FilterSpecification => ["==", ["get", "index"], index];

function source(map: MapLibreMap, id: string): GeoJSONSource {
  return map.getSource<GeoJSONSource>(id)!;
}
