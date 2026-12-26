export type LonLat = [lon: number, lat: number];

export const RADIANS = Math.PI / 180;
const EARTH_RADIUS_MILES = 3959;
/** How wide the map draws the whole earth at zoom 0. */
export const WORLD_PX = 512;

/** Treats the ground as flat, which is accurate enough for places near each other. */
export function milesBetween([fromLon, fromLat]: LonLat, [toLon, toLat]: LonLat): number {
  const { lat, lon } = degreesAround((fromLat + toLat) / 2, 1);
  return Math.hypot((toLat - fromLat) / lat, (toLon - fromLon) / lon);
}

export function degreesAround(lat: number, miles: number): { lat: number; lon: number } {
  const degrees = miles / EARTH_RADIUS_MILES / RADIANS;
  return { lat: degrees, lon: degrees / Math.cos(lat * RADIANS) };
}

export function pixelsPerMile(lat: number, zoom: number): number {
  return (WORLD_PX * 2 ** zoom * degreesAround(lat, 1).lon) / 360;
}

export const mercatorY = (lat: number) => Math.asinh(Math.tan(lat * RADIANS));

/** A place on the flat map, in radians, with y upwards. */
export type MercatorPoint = { x: number; y: number };

export const toMercator = ([lon, lat]: LonLat): MercatorPoint => ({ x: lon * RADIANS, y: mercatorY(lat) });

export const latitudeAt = (y: number) => Math.atan(Math.sinh(y)) / RADIANS;

/** The y at x on the line through (xs, ys), held flat beyond either end. The xs must be sorted. */
export function interpolate(x: number, xs: number[], ys: number[]): number {
  const after = firstIndexAbove(x, xs);
  if (after === 0) return ys[0]!;
  if (after === xs.length) return ys.at(-1)!;
  const share = (x - xs[after - 1]!) / (xs[after]! - xs[after - 1]!);
  return ys[after - 1]! + share * (ys[after]! - ys[after - 1]!);
}

/** The length of the list when nothing in it is above x. */
export function firstIndexAbove(x: number, sorted: number[]): number {
  let [low, high] = [0, sorted.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle]! > x) high = middle;
    else low = middle + 1;
  }
  return low;
}
