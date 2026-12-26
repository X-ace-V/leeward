import type { MapLibreMap } from "maplibre-gl";

import type { Trip, TripRequest } from "../api";
import type { Box, Pixel, Side } from "./boxes";
import type { LonLat } from "./geometry";
import { placeCityName, shortPlaceName } from "./labels";

const EDGE_PX = 8;
const ATTRIBUTION_PX = 24;
/** The corner on the top right that the zoom buttons take, on any screen. */
const ZOOM_BUTTONS_PX = { width: 100, height: 70 };

export type CityLabel = { name: string; position: LonLat; side: Side };

/**
 * Finds places for the names of the two cities, where they cover neither each other nor the chosen
 * road, as it is on the screen now.
 */
export function createLabelPlacer(map: MapLibreMap, { routes }: Trip, request: TripRequest) {
  const lines = routes.map(({ points }) => points.map(([lat, lon]): LonLat => [lon, lat]));

  return function placeLabels(selectedIndex: number) {
    const { clientWidth, clientHeight } = map.getContainer();
    const frame: Box = {
      left: EDGE_PX,
      right: clientWidth - EDGE_PX,
      top: EDGE_PX,
      bottom: clientHeight - ATTRIBUTION_PX,
    };
    const chosenLine = lines[selectedIndex]!;
    const chosenRoad = chosenLine.map((position): Pixel => map.project(position));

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
    return ends.map(({ name, position }): CityLabel => {
      const pixel = map.project(position);
      const { side, box } = placeCityName(name, pixel, chosenRoad, { frame, taken });
      taken.push(box);
      return { name, position, side };
    });
  };
}
