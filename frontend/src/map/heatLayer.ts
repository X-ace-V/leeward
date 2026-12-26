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

  // Heat covers land and water, but roads, rivers and borders stay visible on top.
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

export function showHeat(map: MapLibreMap, grid: HeatGrid, { heatmap }: Trip, hour: number) {
  const pixels = heatPixels(
    grid,
    heatmap.points.map(({ risks }) => risks[hour]!),
  );
  map.getSource<ImageSource>(HEAT)!.updateImage({
    image: new ImageData(pixels, grid.columns, grid.rows),
    coordinates: grid.corners,
  });
}

export function setHeatVisible(map: MapLibreMap, isVisible: boolean) {
  map.setLayoutProperty(HEAT, "visibility", isVisible ? "visible" : "none");
}
