import type { Feature, FeatureCollection, LineString, Point } from "geojson";

import type { Risk, Route } from "../api";
import type { Drive } from "./drive";
import type { LonLat } from "./geometry";
import type { CityLabel } from "./placeLabels";
import { roadBetween } from "./road";

// GeoJSON and MapLibre put longitude first; the API puts latitude first.

export function routeLines(routes: Route[]): FeatureCollection<LineString, { index: number }> {
  return collect(
    routes.map(({ points }, index) =>
      line(
        points.map(([lat, lon]) => [lon, lat]),
        { index },
      ),
    ),
  );
}

/** Only where there is risk, as the line below already says the rest. */
export function riskyStretches(drives: Drive[]): FeatureCollection<LineString, { risk: Risk }> {
  const stretches = drives.flatMap((drive) => roadStretches(drive).features);
  return collect(stretches.filter(({ properties }) => properties.risk > 0));
}

export function roadStretches({ road, stretches }: Drive): FeatureCollection<LineString, { risk: Risk }> {
  return collect(
    stretches.map(({ risk, fromMile, toMile }) =>
      line(roadBetween(road, fromMile, toMile), { risk }),
    ),
  );
}

export function cityNames(cities: CityLabel[]): FeatureCollection<Point, Omit<CityLabel, "position">> {
  return collect(cities.map(({ position, ...properties }) => dot(position, properties)));
}

/** The smallest box around every route. */
export function tripBounds(routes: Route[]): [southWest: LonLat, northEast: LonLat] {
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

export function line<P>(coordinates: LonLat[], properties: P): Feature<LineString, P> {
  return { type: "Feature", properties, geometry: { type: "LineString", coordinates } };
}

function dot<P>(coordinates: LonLat, properties: P): Feature<Point, P> {
  return { type: "Feature", properties, geometry: { type: "Point", coordinates } };
}
