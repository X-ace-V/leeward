import type { MapLibreMap } from "maplibre-gl";

import type { Trip, TripRequest } from "../api";
import type { Box, Pixel, Side } from "./boxes";
import type { LonLat } from "./geometry";
import { placeCityName, placeTag, shortPlaceName, tagCandidates } from "./labels";

const EDGE_PX = 8;
/** The corner on the top right that the zoom buttons take, on any screen. */
const ZOOM_BUTTONS_PX = { width: 100, height: 70 };

export type CityLabel = { name: string; position: LonLat; side: Side };
export type TagLabel = { index: number; position: LonLat; side: Side };

/**
 * Finds places for the names of the two cities and the tags of the other routes, where they cover
 * neither each other nor the chosen road, as it is on the screen now.
 */
export function createLabelPlacer(map: MapLibreMap, { routes }: Trip, request: TripRequest) {
  const candidates = tagCandidates(routes);
  const lines = routes.map(({ points }) => points.map(([lat, lon]): LonLat => [lon, lat]));

  return function placeLabels(selectedIndex: number, bottomSpace: number) {
    const { clientWidth, clientHeight } = map.getContainer();
    const frame: Box = {
      left: EDGE_PX,
      right: clientWidth - EDGE_PX,
      top: EDGE_PX,
      bottom: clientHeight - bottomSpace,
    };
    const pixelLines = lines.map((line) => line.map((position): Pixel => map.project(position)));
    const chosenRoad = pixelLines[selectedIndex]!;
    const chosenLine = lines[selectedIndex]!;

    const ends = [
      { name: shortPlaceName(request.origin.name), position: chosenLine[0]! },
      { name: shortPlaceName(request.destination.name), position: chosenLine.at(-1)! },
    ];
    const taken: Box[] = [
      {
        left: clientWidth - ZOOM_BUTTONS_PX.width,
        right: clientWidth,
        top: 0,
        bottom: ZOOM_BUTTONS_PX.height,
      },
    ];
    const cities = ends.map(({ name, position }): CityLabel => {
      const pixel = map.project(position);
      const { side, box } = placeCityName(name, pixel, chosenRoad, { frame, taken });
      taken.push(box);
      return { name, position, side };
    });

    const tags = routes.flatMap((route, index): TagLabel[] => {
      if (index === selectedIndex) return [];
      const placed = placeTag(
        route,
        index,
        candidates[index]!.map((position) => ({ position, pixel: map.project(position) })),
        {
          frame,
          lines: pixelLines.filter((_, other) => other !== index),
          taken,
        },
      );
      if (!placed) return [];
      taken.push(placed.box);
      return [{ index, position: placed.position, side: placed.side }];
    });
    return { cities, tags };
  };
}
