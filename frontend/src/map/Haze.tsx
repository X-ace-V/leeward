import type { MapLibreMap } from "maplibre-gl";
import { useEffect, useMemo } from "react";

import type { Trip } from "../api";
import { forecastHour } from "./drive";
import { buildTripHeatGrid, showHeat } from "./heatLayer";
import { useGlide } from "./useGlide";

type HazeProps = { map: MapLibreMap; trip: Trip; departure: string; hour: number };

/** The weather around every route at one time. From one hour to the next it blends. */
export function Haze({ map, trip, departure, hour }: HazeProps) {
  const grid = useMemo(() => buildTripHeatGrid(trip), [trip]);
  const shownHour = useGlide(forecastHour(departure, trip.heatmap.start, hour));

  useEffect(() => showHeat(map, grid, trip, shownHour), [map, grid, trip, shownHour]);

  return null;
}
