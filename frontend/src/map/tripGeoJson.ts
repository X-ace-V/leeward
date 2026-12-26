import type { Feature, FeatureCollection, LineString, Point } from "geojson";
import type { LngLatBoundsLike } from "maplibre-gl";

import type { Checkpoint, Risk, Route } from "../api";

// GeoJSON and MapLibre put longitude first; the API puts latitude first.

export function routeLines(routes: Route[]): FeatureCollection<LineString, { index: number }> {
  return collect(
    routes.map(({ points }, index) => ({
      type: "Feature",
      properties: { index },
      geometry: { type: "LineString", coordinates: points.map(([lat, lon]) => [lon, lat]) },
    })),
  );
}

export function checkpointDots(
  checkpoints: Checkpoint[],
): FeatureCollection<Point, { index: number; risk: Risk }> {
  return collect(
    checkpoints.map(({ lat, lon, risk }, index) => ({
      type: "Feature",
      properties: { index, risk },
      geometry: { type: "Point", coordinates: [lon, lat] },
    })),
  );
}

export function tripEnds(route: Route): FeatureCollection<Point, { label: string }> {
  const ends = [
    { label: "Start", point: route.points[0] },
    { label: "End", point: route.points.at(-1) },
  ];
  return collect(
    ends.flatMap(({ label, point }) =>
      point
        ? {
            type: "Feature",
            properties: { label },
            geometry: { type: "Point", coordinates: [point[1], point[0]] },
          }
        : [],
    ),
  );
}

/** The smallest box around every route, as [[west, south], [east, north]]. */
export function tripBounds(routes: Route[]): LngLatBoundsLike {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lat, lon] of routes.flatMap(({ points }) => points)) {
    west = Math.min(west, lon);
    south = Math.min(south, lat);
    east = Math.max(east, lon);
    north = Math.max(north, lat);
  }
  return [
    [west, south],
    [east, north],
  ];
}

export function collect<G extends LineString | Point, P>(
  features: Feature<G, P>[],
): FeatureCollection<G, P> {
  return { type: "FeatureCollection", features };
}
