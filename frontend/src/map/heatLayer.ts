import type { ImageSource, MapLibreMap } from "maplibre-gl";

import type { Trip } from "../api";
import { buildHeatGrid, type HeatGrid } from "./heatGrid";
import { heatPixels } from "./heatImage";

const HEAT = "heat";
/** Added to the checkpoint spacing, so that the reaches of neighbouring points overlap well. */
const EXTRA_REACH_MILES = 35;
/** MapLibre needs corners that span an area, even before there is an image. */
const PLACEHOLDER_CORNERS: HeatGrid["corners"] = [
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0],
];

/** Adds the heat layer, empty until showHeat fills it. */
export function addHeatLayer(map: MapLibreMap) {
  map.addSource(HEAT, { type: "image", coordinates: PLACEHOLDER_CORNERS });

  // Haze covers land and water, but roads and borders stay visible on top.
  const firstLine = map.getStyle().layers.find(({ type }) => type === "line")?.id;
  map.addLayer(
    { id: HEAT, type: "raster", source: HEAT, paint: { "raster-fade-duration": 0 } },
    firstLine,
  );
}

export function buildTripHeatGrid({ routes, heatmap }: Trip): HeatGrid {
  const [first, second] = routes[0]!.checkpoints;
  return buildHeatGrid(heatmap.points, second!.mile - first!.mile + EXTRA_REACH_MILES);
}

/** The hour may lie between two hours of the forecast, on the way from one to the other. */
export function showHeat(map: MapLibreMap, grid: HeatGrid, { heatmap }: Trip, hour: number) {
  const before = Math.floor(hour);
  const share = hour - before;
  const pointRisks = heatmap.points.map(({ risks }) => {
    const risk = risks[before]!;
    return share ? risk + share * (risks[before + 1]! - risk) : risk;
  });
  map.getSource<ImageSource>(HEAT)!.updateImage({
    image: new ImageData(heatPixels(grid, pointRisks), grid.columns, grid.rows),
    coordinates: grid.corners,
  });
}

export function setHeatVisible(map: MapLibreMap, isVisible: boolean) {
  map.setLayoutProperty(HEAT, "visibility", isVisible ? "visible" : "none");
}
