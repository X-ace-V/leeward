import type { Heatmap } from "../api";
import {
  degreesAround,
  latitudeAt,
  type LonLat,
  type MercatorPoint,
  mercatorY,
  milesBetween,
  RADIANS,
  toMercator,
} from "./geometry";

const CELLS_PER_REACH = 8;
/** The outer part of the reach, where the heat fades out. */
const FADE_SHARE = 0.4;
/** Points this near each other, as a share of the reach, speak for the same place. */
const CROWD_SHARE = 0.25;
/** How far from a point its own weather wins, as a share of the reach. Less looks like tiles. */
const SOFT_SHARE = 0.15;

/**
 * A grid over the trip's area, with everything about it that stays the same from hour to hour.
 * Its cells are square in Mercator units, as the map stretches an image evenly between its corners.
 */
export type HeatGrid = {
  columns: number;
  rows: number;
  /** Clockwise from the top left, as [longitude, latitude]. */
  corners: [LonLat, LonLat, LonLat, LonLat];
  /** How strongly each cell shows, from 0 away from the routes to 1 near them. */
  strengths: Float32Array;
  influences: Influence[];
  /** The point nearest to each cell, or -1 where none is within reach. */
  nearestPoints: Int32Array;
};

/** The cells that one point reaches, and its share in the value of each. */
type Influence = { cells: Uint32Array; shares: Float32Array };

type Position = { lat: number; lon: number };

export function buildHeatGrid(points: Heatmap["points"], reachMiles: number): HeatGrid {
  const frame = frameAround(points, reachMiles);
  const cellCount = frame.columns * frame.rows;
  const strengths = new Float32Array(cellCount);
  const totals = new Float32Array(cellCount);
  const nearestPoints = new Int32Array(cellCount).fill(-1);
  const nearestMiles = new Float32Array(cellCount).fill(Infinity);

  const influences = points.map((point, index) => {
    const crowding = crowdingAt(point, points, reachMiles);
    const cells: number[] = [];
    const shares: number[] = [];
    forEachCellNear(frame, point, reachMiles, (cell, miles) => {
      const weight = weightAt(miles, reachMiles) / crowding;
      cells.push(cell);
      shares.push(weight);
      totals[cell]! += weight;
      strengths[cell] = Math.max(strengths[cell]!, strengthAt(miles, reachMiles));
      if (miles < nearestMiles[cell]!) {
        nearestMiles[cell] = miles;
        nearestPoints[cell] = index;
      }
    });
    return { cells: Uint32Array.from(cells), shares: Float32Array.from(shares) };
  });

  for (const { cells, shares } of influences) {
    cells.forEach((cell, index) => (shares[index]! /= totals[cell]!));
  }
  return { ...frame, strengths, influences, nearestPoints };
}

/** The cell at a place on the Mercator map, or undefined outside the grid. */
export function cellAt({ columns, rows, corners }: HeatGrid, { x, y }: MercatorPoint): number | undefined {
  const [topLeft, , bottomRight] = corners.map(toMercator) as [MercatorPoint, MercatorPoint, MercatorPoint];
  const column = Math.floor(((x - topLeft.x) / (bottomRight.x - topLeft.x)) * columns);
  const row = Math.floor(((y - topLeft.y) / (bottomRight.y - topLeft.y)) * rows);
  if (column < 0 || column >= columns || row < 0 || row >= rows) return undefined;
  return row * columns + column;
}

/**
 * The risk in every cell, given the risk at each point. It is 0 where no point reaches.
 * Risks between two levels are welcome.
 */
export function interpolateRisks(grid: HeatGrid, pointRisks: number[]): Float32Array {
  const risks = new Float32Array(grid.columns * grid.rows);
  grid.influences.forEach(({ cells, shares }, point) => {
    const risk = pointRisks[point]!;
    // Most weather is calm, and a Low point adds nothing to the sum.
    if (risk === 0) return;
    for (let index = 0; index < cells.length; index++) {
      risks[cells[index]!]! += risk * shares[index]!;
    }
  });
  return risks;
}

/** The smallest frame that holds everything within reach of the points. */
function frameAround(points: Position[], reachMiles: number) {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { lat, lon } of points) {
    const { lat: latReach, lon: lonReach } = degreesAround(lat, reachMiles);
    west = Math.min(west, lon - lonReach);
    south = Math.min(south, lat - latReach);
    east = Math.max(east, lon + lonReach);
    north = Math.max(north, lat + latReach);
  }
  const top = mercatorY(north);
  const height = top - mercatorY(south);
  const width = (east - west) * RADIANS;
  const cellSize = (degreesAround(south, reachMiles).lon * RADIANS) / CELLS_PER_REACH;
  const columns = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const right = west + (columns * cellSize) / RADIANS;
  const bottom = latitudeAt(top - rows * cellSize);
  const corners: HeatGrid["corners"] = [
    [west, north],
    [right, north],
    [right, bottom],
    [west, bottom],
  ];
  return { columns, rows, corners, west, top, cellSize };
}

function forEachCellNear(
  { columns, rows, west, top, cellSize }: ReturnType<typeof frameAround>,
  point: Position,
  reachMiles: number,
  visit: (cell: number, miles: number) => void,
) {
  const reach = degreesAround(point.lat, reachMiles);
  const columnAt = (lon: number) => Math.floor(((lon - west) * RADIANS) / cellSize);
  const rowAt = (lat: number) => Math.floor((top - mercatorY(lat)) / cellSize);
  const firstColumn = Math.max(0, columnAt(point.lon - reach.lon));
  const lastColumn = Math.min(columns - 1, columnAt(point.lon + reach.lon));
  const firstRow = Math.max(0, rowAt(point.lat + reach.lat));
  const lastRow = Math.min(rows - 1, rowAt(point.lat - reach.lat));

  for (let row = firstRow; row <= lastRow; row++) {
    const lat = latitudeAt(top - (row + 0.5) * cellSize);
    for (let column = firstColumn; column <= lastColumn; column++) {
      const lon = west + ((column + 0.5) * cellSize) / RADIANS;
      const miles = milesBetween([point.lon, point.lat], [lon, lat]);
      if (miles < reachMiles) visit(row * columns + column, miles);
    }
  }
}

/** Far larger near the point, so its own weather wins there, and ends at the reach. */
function weightAt(miles: number, reachMiles: number): number {
  return ((reachMiles - miles) / (miles + reachMiles * SOFT_SHARE)) ** 2;
}

/**
 * How many points share this place, counting nearer ones for more. Dividing by it keeps a road
 * that three routes use from outweighing a road that one route uses.
 */
function crowdingAt(point: Position, points: Position[], reachMiles: number): number {
  let crowding = 0;
  for (const other of points) {
    crowding += Math.max(0, 1 - milesBetween([point.lon, point.lat], [other.lon, other.lat]) / (reachMiles * CROWD_SHARE));
  }
  return crowding;
}

function strengthAt(miles: number, reachMiles: number): number {
  const inward = Math.min(1, (1 - miles / reachMiles) / FADE_SHARE);
  return inward * inward * (3 - 2 * inward);
}
