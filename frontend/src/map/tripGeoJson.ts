import type { Feature, FeatureCollection, LineString, Point } from "geojson";

import type { Risk, Route } from "../api";
import type { Drive } from "./drive";
import { type LonLat, pixelsPerMile } from "./geometry";
import type { MapLabel } from "./placeLabels";
import { pointAtMile, roadBetween } from "./road";

const LEAST_DOT_GAP_PX = 12;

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

/**
 * The checkpoints between the two cities. From afar only every second, fourth or eighth one shows,
 * and so on, so that they never run together.
 */
export function checkpointDots({ checkpoints, road }: Drive): FeatureCollection<Point, { fromZoom: number }> {
  const spacingMiles = checkpoints[1]!.mile;
  return collect(
    checkpoints.slice(1, -1).map(({ lat, mile }, index) => {
      const place = index + 1;
      const largestPowerOfTwo = place & -place;
      const gapPx = largestPowerOfTwo * spacingMiles * pixelsPerMile(lat, 0);
      // On the drawn line and not beside it, or a tap on the dot could miss the road.
      return dot(pointAtMile(road, mile), { fromZoom: Math.log2(LEAST_DOT_GAP_PX / gapPx) });
    }),
  );
}

export function labelPoints(labels: MapLabel[]): FeatureCollection<Point, Omit<MapLabel, "position">> {
  return collect(labels.map(({ position, ...properties }) => dot(position, properties)));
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
