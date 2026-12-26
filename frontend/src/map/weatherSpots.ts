import { randomAt, smoothstep } from "../scene/noise";
import type { Box } from "./boxes";
import { type Camera, fromPixel } from "./camera";
import { type MercatorPoint, WORLD_PX } from "./geometry";

/** At least this far apart, on average. */
const GAP_PX = 24;
/** Deep enough that a spot sits anywhere in its square and not in a pattern. */
const FINEST_LEVEL = 24;
const FADE_ZOOMS = 0.2;

/** A place on the land where weather can be drawn. */
export type WeatherSpot = MercatorPoint & {
  /** A number of its own, for everything that differs by chance. */
  seed: number;
  /** The zoom from which there is room for it. */
  firstZoom: number;
};

/**
 * Spreads spots over the land in view, always equally dense on the screen. Each stays at its place
 * while the map moves: zooming in adds others between them, and zooming out takes those away again.
 * To do so, the land is cut into squares, and each of these into four for the next level. A square
 * has one spot, which it shares with one of its four.
 */
export function spreadSpots(camera: Camera, view: Box): WeatherSpot[] {
  const level = levelOf(camera);
  const size = squareSize(level);
  const from = fromPixel(camera, { x: view.left, y: view.top });
  const to = fromPixel(camera, { x: view.right, y: view.bottom });
  const spots: WeatherSpot[] = [];
  for (let row = Math.floor(to.y / size); row * size <= from.y; row++) {
    for (let column = Math.floor(from.x / size); column * size <= to.x; column++) {
      spots.push(spotIn(level, column, row));
    }
  }
  return spots;
}

/** Spots for one level serve all zooms up to the next. */
export const levelOf = ({ zoom }: Camera) => Math.floor(zoom) + 1;

/** From 0 to 1 while the map zooms in and the spot appears. */
export const presenceOf = ({ firstZoom }: WeatherSpot, zoom: number) =>
  smoothstep(firstZoom, firstZoom + FADE_ZOOMS, zoom);

function spotIn(level: number, column: number, row: number): WeatherSpot {
  let [x, y] = [column, row];
  for (let finer = level; finer < FINEST_LEVEL; finer++) {
    const child = childWithSpot(finer, x, y);
    x = 2 * x + (child & 1);
    y = 2 * y + (child >> 1);
  }
  const size = squareSize(FINEST_LEVEL);
  const seed = seedOf(FINEST_LEVEL, x, y);
  return { x: x * size, y: y * size, seed, firstZoom: firstZoomOf(level, column, row, seed) };
}

/** Goes up through the larger squares for as long as the spot is theirs too. */
function firstZoomOf(level: number, column: number, row: number, seed: number): number {
  let [coarser, x, y] = [level, column, row];
  while (coarser > 0) {
    const child = (x & 1) + 2 * (y & 1);
    [coarser, x, y] = [coarser - 1, x >> 1, y >> 1];
    if (childWithSpot(coarser, x, y) !== child) {
      // Four times as many spots by the next level, growing as fast as the land does.
      const share = Math.log(1 + 3 * randomAt(seed)) / Math.log(4);
      return coarser + share * (1 - FADE_ZOOMS);
    }
  }
  return 0;
}

const childWithSpot = (level: number, column: number, row: number) =>
  Math.floor(randomAt(seedOf(level, column, row)) * 4);

const seedOf = (level: number, column: number, row: number) =>
  Math.floor(randomAt(column, level) * 2 ** 31) ^ Math.floor(randomAt(row, level + 100) * 2 ** 31);

/** The side of a square in radians, which is GAP_PX on the screen at the zoom of its level. */
const squareSize = (level: number) => (GAP_PX * 2 * Math.PI) / (WORLD_PX * 2 ** level);
