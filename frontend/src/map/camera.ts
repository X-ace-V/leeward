import type { MapLibreMap } from "maplibre-gl";

import type { Pixel } from "./boxes";
import { type LonLat, type MercatorPoint, toMercator, WORLD_PX } from "./geometry";

/** How the flat map lies on the screen now. Far faster than asking the map for each of many places. */
export type Camera = {
  zoom: number;
  pixelsPerRadian: number;
  /** Where the place at 0 degrees north and 0 degrees east would be. */
  origin: Pixel;
};

export function readCamera(map: MapLibreMap): Camera {
  const zoom = map.getZoom();
  return {
    zoom,
    pixelsPerRadian: (WORLD_PX * 2 ** zoom) / (2 * Math.PI),
    origin: map.project([0, 0]),
  };
}

export const toPixel = ({ origin, pixelsPerRadian }: Camera, { x, y }: MercatorPoint): Pixel => ({
  x: origin.x + x * pixelsPerRadian,
  y: origin.y - y * pixelsPerRadian,
});

export const fromPixel = ({ origin, pixelsPerRadian }: Camera, { x, y }: Pixel): MercatorPoint => ({
  x: (x - origin.x) / pixelsPerRadian,
  y: (origin.y - y) / pixelsPerRadian,
});

export const placeOnScreen = (camera: Camera, place: LonLat) => toPixel(camera, toMercator(place));
