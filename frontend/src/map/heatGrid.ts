import type { Heatmap } from "../api";

const EARTH_RADIUS_MILES = 3959;
const CELLS_PER_REACH = 12;
/** The outer part of the reach, where the heat fades out. */
const FADE_SHARE = 0.4;
/** Points this near each other, as a share of the reach, speak for the same place. */
const CROWD_SHARE = 0.25;
const RADIANS = Math.PI / 180;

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
};

type LonLat = [lon: number, lat: number];

/** The cells that one point reaches, and its share in the value of each. */
type Influence = { cells: Uint32Array; shares: Float32Array };

type Position = { lat: number; lon: number };

export function buildHeatGrid(points: Heatmap["points"], reachMiles: number): HeatGrid {
  const frame = frameAround(points, reachMiles);
  const cellCount = frame.columns * frame.rows;
  const strengths = new Float32Array(cellCount);
  const totals = new Float32Array(cellCount);

  const influences = points.map((point) => {
    const crowding = crowdingAt(point, points, reachMiles);
    const cells: number[] = [];
    const shares: number[] = [];
    forEachCellNear(frame, point, reachMiles, (cell, miles) => {
      const weight = weightAt(miles, reachMiles) / crowding;
      cells.push(cell);
      shares.push(weight);
      totals[cell]! += weight;
      strengths[cell] = Math.max(strengths[cell]!, strengthAt(miles, reachMiles));
    });
    return { cells: Uint32Array.from(cells), shares: Float32Array.from(shares) };
  });

  for (const { cells, shares } of influences) {
    cells.forEach((cell, index) => (shares[index]! /= totals[cell]!));
  }
  return { ...frame, strengths, influences };
}

/** The risk in every cell, given the risk at each point. It is 0 where no point reaches. */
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
      const miles = milesBetween(point, { lat, lon });
      if (miles < reachMiles) visit(row * columns + column, miles);
    }
  }
}

/** Grows without limit near the point, so its own weather wins there, and ends at the reach. */
function weightAt(miles: number, reachMiles: number): number {
  const distance = Math.max(miles, 0.01);
  return ((reachMiles - distance) / distance) ** 2;
}

/**
 * How many points share this place, counting nearer ones for more. Dividing by it keeps a road
 * that three routes use from outweighing a road that one route uses.
 */
function crowdingAt(point: Position, points: Position[], reachMiles: number): number {
  let crowding = 0;
  for (const other of points) {
    crowding += Math.max(0, 1 - milesBetween(point, other) / (reachMiles * CROWD_SHARE));
  }
  return crowding;
}

function strengthAt(miles: number, reachMiles: number): number {
  const inward = Math.min(1, (1 - miles / reachMiles) / FADE_SHARE);
  return inward * inward * (3 - 2 * inward);
}

/** Treats the ground as flat, which is accurate enough within a point's reach. */
function milesBetween(from: Position, to: Position): number {
  const { lat, lon } = degreesAround(from.lat, 1);
  return Math.hypot((to.lat - from.lat) / lat, (to.lon - from.lon) / lon);
}

function degreesAround(lat: number, miles: number): Position {
  const degrees = miles / EARTH_RADIUS_MILES / RADIANS;
  return { lat: degrees, lon: degrees / Math.cos(lat * RADIANS) };
}

const mercatorY = (lat: number) => Math.asinh(Math.tan(lat * RADIANS));
const latitudeAt = (y: number) => Math.atan(Math.sinh(y)) / RADIANS;
