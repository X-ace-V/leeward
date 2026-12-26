import { expect, test } from "vitest";

import type { Heatmap, Risk } from "../api";
import { makeHeatPoint } from "../testTrips";
import { toMercator } from "./geometry";
import { buildHeatGrid, cellAt as cellAtPlace, type HeatGrid, interpolateRisks } from "./heatGrid";

const REACH_MILES = 60;

type Point = Heatmap["points"][number];

const point = (lat: number, lon: number, risk: Risk) => makeHeatPoint(lat, lon, [risk]);

const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/** Finds the cell from the corners alone, as the map does when it stretches the image. */
function cellAt({ columns, rows, corners }: HeatGrid, lat: number, lon: number): number {
  const [[west, north], , [east, south]] = corners;
  const column = Math.floor(((lon - west) / (east - west)) * columns);
  const down = (mercatorY(north) - mercatorY(lat)) / (mercatorY(north) - mercatorY(south));
  return Math.floor(down * rows) * columns + column;
}

function heatAt(points: Point[], lat: number, lon: number) {
  const grid = buildHeatGrid(points, REACH_MILES);
  const risks = interpolateRisks(
    grid,
    points.map(({ risks }) => risks[0]!),
  );
  const cell = cellAt(grid, lat, lon);
  return { risk: risks[cell]!, strength: grid.strengths[cell]! };
}

const calm = point(40, -100, 0);
const severe = point(40, -99.5, 3);

test("a point shows its own weather at full strength", () => {
  expect(heatAt([calm, severe], 40, -99.5).risk).toBeCloseTo(3, 0);
  expect(heatAt([calm, severe], 40, -100).risk).toBeCloseTo(0, 0);
  expect(heatAt([calm, severe], 40, -100).strength).toBe(1);
});

test("between two points, the risk rises steadily from one to the other", () => {
  const risks = [-99.9, -99.8, -99.7, -99.6].map((lon) => heatAt([calm, severe], 40, lon).risk);

  expect(risks).toEqual([...risks].sort((a, b) => a - b));
  expect(risks[0]).toBeLessThan(0.75);
  expect(risks[3]).toBeGreaterThan(2.25);
});

test("many points with the same weather look like one", () => {
  const crowd = Array.from({ length: 10 }, (_, index) => point(40 + index / 50, -100, 2));
  expect(heatAt(crowd, 40.1, -99.8).risk).toBeCloseTo(2);
});

test("repeated points do not outweigh a single one", () => {
  const once = heatAt([calm, severe], 40, -99.75).risk;
  const repeated = heatAt([calm, calm, calm, calm, severe], 40, -99.75).risk;
  expect(repeated).toBeCloseTo(once);
});

test("heat fades out at the reach", () => {
  const corner = point(41.5, -102, 0);
  const nearTheEdge = heatAt([calm, corner], 40 - 50 / 69, -100).strength;

  expect(nearTheEdge).toBeGreaterThan(0);
  expect(nearTheEdge).toBeLessThan(0.7);
  expect(heatAt([calm, corner], 40, -102).strength).toBe(0);
});

test("points 50 miles apart leave no gap between them", () => {
  const fiftyMilesWest = point(40, -100.944, 0);
  expect(heatAt([calm, fiftyMilesWest], 40, -100.472).strength).toBe(1);
});

test("rows follow the map's projection, so places far north and south both line up", () => {
  const seattle = point(47.61, -122.33, 4);
  const omaha = point(41.26, -95.93, 2);
  const miami = point(25.76, -80.19, 3);
  for (const { lat, lon, risks } of [seattle, omaha, miami]) {
    const { risk, strength } = heatAt([seattle, omaha, miami], lat, lon);
    expect(risk).toBeCloseTo(risks[0]!);
    expect(strength).toBe(1);
  }
});

test("each cell knows its nearest point, however many others are around", () => {
  const points = [calm, calm, severe];
  const grid = buildHeatGrid(points, REACH_MILES);
  const nearestTo = ({ lat, lon }: Point) => grid.nearestPoints[cellAt(grid, lat, lon)];

  expect(nearestTo(severe)).toBe(2);
  expect(nearestTo(calm)).toBe(0);
});

test("a place on the map finds its cell, or none outside the grid", () => {
  const grid = buildHeatGrid([calm, severe], REACH_MILES);
  expect(cellAtPlace(grid, toMercator([severe.lon, severe.lat]))).toBe(cellAt(grid, severe.lat, severe.lon));
  expect(cellAtPlace(grid, toMercator([0, 0]))).toBeUndefined();
});
