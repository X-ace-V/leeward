import type { MapLibreMap } from "maplibre-gl";

import type { Trip } from "../api";
import type { PlayClock } from "../playClock";
import { createTruckPainter } from "../truck/truckPainter";
import { truckStateAt } from "../truck/truckWeather";
import { createArrivalRings } from "./arrivalRings";
import { type Drive, fastestDrive, forecastHour, headsWest, truckPosition } from "./drive";
import { buildTripHeatGrid, showHeat } from "./heatLayer";
import { createOverlay } from "./overlay";

/** Puts the wheels just above the widest road. */
const ABOVE_ROAD_PX = 5;
const TRUCK_WIDTH = { wide: 60, small: 46 };

/** Everything on the map that follows the clock: the haze and the fastest truck. */
export function createLiveTrip(
  map: MapLibreMap,
  trip: Trip,
  drives: Drive[],
  clock: PlayClock,
) {
  const grid = buildTripHeatGrid(trip);
  const overlay = createOverlay(map);
  const paintTruck = overlay && createTruckPainter(overlay.context);
  const rings = createArrivalRings(map);
  const smallScreen = matchMedia("(max-width: 799px)");
  const fastest = fastestDrive(drives);
  const departure = drives[0]!.checkpoints[0]!.eta;

  let shown = clock.getState();
  let shownHazeHour: number | undefined;
  let hasMoved = false;

  function updateHaze() {
    const hour = forecastHour(departure, trip.heatmap.start, shown.hour);
    if (hour === shownHazeHour) return;
    shownHazeHour = hour;
    showHeat(map, grid, trip, hour);
  }

  function paint() {
    if (!overlay) return;
    hasMoved = false;
    const hour = clock.canTravel ? shown.hour : 0;
    const { x, y } = map.project(truckPosition(fastest, hour));
    overlay.clear();
    paintTruck!(x, y - ABOVE_ROAD_PX, {
      ...truckStateAt(fastest, hour),
      widthPx: smallScreen.matches ? TRUCK_WIDTH.small : TRUCK_WIDTH.wide,
      headsWest: headsWest(fastest),
      weatherSeconds: shown.weatherSeconds,
    });
  }

  function handleTime() {
    const before = shown;
    shown = clock.getState();
    updateHaze();
    const { arrivalHour, road } = fastest;
    const hasJustArrived = before.hour < arrivalHour && shown.hour >= arrivalHour;
    if (before.status === "playing" && clock.canTravel && hasJustArrived) rings.open(road.points.at(-1)!);
    // The map paints next in this case, and both have to move in the same frame.
    if (map.isMoving()) {
      hasMoved = true;
      map.triggerRepaint();
    } else {
      paint();
    }
  }

  const handleMove = () => {
    hasMoved = true;
  };
  const handleRender = () => {
    if (hasMoved) paint();
  };

  map.on("move", handleMove);
  map.on("render", handleRender);
  const unsubscribe = clock.subscribe(handleTime);
  updateHaze();
  paint();

  return {
    remove() {
      unsubscribe();
      map.off("move", handleMove);
      map.off("render", handleRender);
      rings.remove();
      overlay?.remove();
    },
  };
}
