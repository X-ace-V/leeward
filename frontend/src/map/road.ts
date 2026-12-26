import type { Route } from "../api";
import { firstIndexAbove, interpolate, type LonLat, milesBetween, RADIANS } from "./geometry";

/** A route's line, with the miles driven at each of its points. */
export type Road = { points: LonLat[]; miles: number[] };

type Nearest = { mile: number; milesAway: number };

/** How far a place may sit from where the plain length of the line puts it. */
const DRIFT_SHARE = 0.01;
const DRIFT_MILES = 1;

/**
 * The server thins the line, which shortens winding stretches more than straight ones. So the
 * miles are pinned to the checkpoints, whose places and miles are both exact.
 */
export function measureRoad({ points, checkpoints, distance_miles }: Route): Road {
  const line = points.map(([lat, lon]): LonLat => [lon, lat]);
  const lengths = [0];
  for (let index = 1; index < line.length; index++) {
    lengths.push(lengths[index - 1]! + milesBetween(line[index - 1]!, line[index]!));
  }
  const scale = distance_miles / (lengths.at(-1) || 1);
  const rough: Road = { points: line, miles: lengths.map((length) => length * scale) };

  const drift = distance_miles * DRIFT_SHARE + DRIFT_MILES;
  const pins = { rough: [0], exact: [0] };
  for (const { lat, lon, mile } of checkpoints.slice(1, -1)) {
    const found = nearestOnRoad(rough, [lon, lat], mile - drift, mile + drift).mile;
    if (found <= pins.rough.at(-1)! || found >= distance_miles) continue;
    pins.rough.push(found);
    pins.exact.push(mile);
  }
  pins.rough.push(distance_miles);
  pins.exact.push(distance_miles);
  return { points: line, miles: rough.miles.map((mile) => interpolate(mile, pins.rough, pins.exact)) };
}

export function pointAtMile({ points, miles }: Road, mile: number): LonLat {
  const after = Math.min(Math.max(firstIndexAbove(mile, miles), 1), miles.length - 1);
  const [start, end] = [points[after - 1]!, points[after]!];
  const length = miles[after]! - miles[after - 1]!;
  const share = length ? Math.min(Math.max((mile - miles[after - 1]!) / length, 0), 1) : 1;
  return [start[0] + share * (end[0] - start[0]), start[1] + share * (end[1] - start[1])];
}

export function roadBetween(road: Road, fromMile: number, toMile: number): LonLat[] {
  const first = firstIndexAbove(fromMile, road.miles);
  const last = firstIndexAbove(toMile, road.miles);
  return [
    pointAtMile(road, fromMile),
    ...road.points.slice(first, last),
    pointAtMile(road, toMile),
  ];
}

/** The place on the road nearest to a point, looking only between two miles if they are given. */
export function nearestOnRoad(
  { points, miles }: Road,
  point: LonLat,
  fromMile = 0,
  toMile = Infinity,
): Nearest {
  let nearest: Nearest = { mile: 0, milesAway: Infinity };
  const last = Math.min(firstIndexAbove(toMile, miles), points.length - 1);
  for (let index = Math.max(firstIndexAbove(fromMile, miles), 1); index <= last; index++) {
    const [start, end] = [points[index - 1]!, points[index]!];
    const share = shareNearest(start, end, point);
    const place: LonLat = [
      start[0] + share * (end[0] - start[0]),
      start[1] + share * (end[1] - start[1]),
    ];
    const milesAway = milesBetween(place, point);
    if (milesAway < nearest.milesAway) {
      const mile = miles[index - 1]! + share * (miles[index]! - miles[index - 1]!);
      nearest = { mile, milesAway };
    }
  }
  return nearest;
}

/** How far along the piece from start to end its nearest place to the point is, from 0 to 1. */
function shareNearest(start: LonLat, end: LonLat, point: LonLat): number {
  // A degree of longitude is shorter than a degree of latitude.
  const squeeze = Math.cos(point[1] * RADIANS) ** 2;
  const [x, y] = [end[0] - start[0], end[1] - start[1]];
  const length = x * x * squeeze + y * y;
  if (length === 0) return 0;
  const along = (point[0] - start[0]) * x * squeeze + (point[1] - start[1]) * y;
  return Math.min(Math.max(along / length, 0), 1);
}
