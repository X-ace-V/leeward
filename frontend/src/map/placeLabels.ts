import type { MapLibreMap } from "maplibre-gl";

import type { TripRequest } from "../api";
import { CAUSE_NAMES } from "../wording";
import { type Box, boxAround, type Pixel, type Side } from "./boxes";
import { causeStretches, type Drive, fastestDrive, type Stretch } from "./drive";
import type { LonLat } from "./geometry";
import { placeCause, placeCityName, shortPlaceName } from "./labels";
import { pointAtMile } from "./road";

const EDGE_PX = 8;
const ATTRIBUTION_PX = 24;
/** What lies on the corners of the map: the zoom buttons, and the legend or the play button. */
const ZOOM_BUTTONS_PX = { width: 100, height: 70 };
const LEGEND_PX = { width: 400, height: 180 };
const SMALL_BUTTONS_HEIGHT_PX = 58;
const RING_REACH_PX = 10;

/** Where on a risky stretch its cause may stand, best first. */
const CAUSE_SHARES = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9];
/** More would turn the map into a list. */
const MOST_CAUSES = 5;

export type MapLabel = { name: string; position: LonLat; side: Side };
export type MapLabels = { cities: MapLabel[]; causes: MapLabel[] };

export const NO_LABELS: MapLabels = { cities: [], causes: [] };

/**
 * Finds places for the names of the two cities and for what makes the chosen road risky, where they
 * cover neither each other nor a road, as it is on the screen now.
 */
export function createLabelPlacer(map: MapLibreMap, drives: Drive[], request: TripRequest) {
  const truckIndex = drives.indexOf(fastestDrive(drives));

  return function placeLabels(selectedIndex: number): MapLabels {
    const { frame, taken } = freeSpace(map);
    const { road, checkpoints } = drives[selectedIndex]!;
    const lines = drives.map(({ road: { points } }) => points.map((point): Pixel => map.project(point)));
    const roads = { chosen: lines[selectedIndex]!, all: lines, truck: lines[truckIndex]! };

    const ends = [
      { name: shortPlaceName(request.origin.name), position: road.points[0]! },
      { name: shortPlaceName(request.destination.name), position: road.points.at(-1)! },
    ];
    const cities = ends.map(({ name, position }): MapLabel => {
      const { side, box } = placeCityName(name, map.project(position), roads, { frame, taken });
      taken.push(box);
      return { name, position, side };
    });

    for (const { position } of ends) {
      const { x, y } = map.project(position);
      taken.push(boxAround({ left: x, right: x, top: y, bottom: y }, RING_REACH_PX));
    }
    const causes: MapLabel[] = [];
    for (const { cause, fromMile, toMile } of mostImportant(causeStretches(checkpoints))) {
      const name = CAUSE_NAMES[cause!];
      const positions = CAUSE_SHARES.map((share) => pointAtMile(road, fromMile + share * (toMile - fromMile)));
      const pixels = positions.map((position): Pixel => map.project(position));
      const placed = placeCause(name, pixels, roads, { frame, taken });
      if (!placed) continue;
      taken.push(placed.box);
      causes.push({ name, position: positions[placed.index]!, side: placed.side });
    }
    return { cities, causes };
  };
}

/** The highest risks first, and among them the longest. */
const mostImportant = (stretches: Stretch[]) =>
  stretches
    .sort((a, b) => b.risk - a.risk || b.toMile - b.fromMile - (a.toMile - a.fromMile))
    .slice(0, MOST_CAUSES);

/** The map without its edges, and the corners that are already taken. */
function freeSpace(map: MapLibreMap): { frame: Box; taken: Box[] } {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const frame = { left: EDGE_PX, right: width - EDGE_PX, top: EDGE_PX, bottom: height - ATTRIBUTION_PX };
  if (matchMedia("(max-width: 799px)").matches) {
    const bottom = height - SMALL_BUTTONS_HEIGHT_PX;
    return { frame: { left: 0, right: width, top: ATTRIBUTION_PX, bottom }, taken: [] };
  }
  const { width: buttonsWidth, height: buttonsHeight } = ZOOM_BUTTONS_PX;
  const zoomButtons = { left: width - buttonsWidth, right: width, top: 0, bottom: buttonsHeight };
  const legend = { left: 0, right: LEGEND_PX.width, top: height - LEGEND_PX.height, bottom: height };
  return { frame, taken: [zoomButtons, legend] };
}
