import type { FeatureCollection, LineString } from "geojson";

import type { Checkpoint, Heatmap, Risk } from "../api";
import { checkpointStretches, type Drive, type Stretch } from "./drive";
import type { LonLat } from "./geometry";
import { roadBetween } from "./road";
import { collect, line } from "./tripGeoJson";

type HeatPoint = Heatmap["points"][number];

/** A part of a road with the same weather throughout, and its risk at each hour of the forecast. */
export type GlowPiece = { path: LonLat[]; risks: Risk[] };

/** The pieces of all roads, without those that stay calm. */
export function planGlow(drives: Drive[], { points }: Heatmap): GlowPiece[] {
  const pieces = drives.flatMap(({ road, checkpoints }) => {
    const stretches = checkpointStretches(checkpoints).map(({ fromMile, toMile }, index) => {
      const { risks } = nearestPoint(points, checkpoints[index]!);
      return { fromMile, toMile, risks };
    });
    return joinSame(stretches).map(({ fromMile, toMile, risks }) => ({
      path: roadBetween(road, fromMile, toMile),
      risks,
    }));
  });
  return pieces.filter(({ risks }) => risks.some((risk) => risk > 0));
}

type LitStretch = Pick<Stretch, "fromMile" | "toMile"> & { risks: Risk[] };

/** Checkpoints near each other share a forecast. On a long trip, this leaves far fewer pieces to light. */
function joinSame(stretches: LitStretch[]): LitStretch[] {
  const joined: LitStretch[] = [];
  for (const stretch of stretches) {
    const last = joined.at(-1);
    if (last?.risks.join() === stretch.risks.join()) last.toMile = stretch.toMile;
    else joined.push({ ...stretch });
  }
  return joined;
}

/** Each piece has its index as its id, by which it gets its colour. */
export function glowLines(pieces: GlowPiece[]): FeatureCollection<LineString> {
  return collect(pieces.map(({ path }, id) => ({ ...line(path, {}), id })));
}

/** Every checkpoint has a point in the heat map, but at a rounded place. */
function nearestPoint(points: HeatPoint[], { lat, lon }: Checkpoint): HeatPoint {
  let nearest = points[0]!;
  let least = Infinity;
  for (const point of points) {
    const distance = (point.lat - lat) ** 2 + (point.lon - lon) ** 2;
    if (distance < least) [nearest, least] = [point, distance];
  }
  return nearest;
}
