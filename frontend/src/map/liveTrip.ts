import type { MapLibreMap } from "maplibre-gl";

import type { Trip } from "../api";
import type { PlayClock } from "../playClock";
import { createTruckPainter } from "../truck/truckPainter";
import { truckStateAt } from "../truck/truckWeather";
import { createArrivalRings } from "./arrivalRings";
import { type Camera, placeOnScreen, readCamera, toPixel } from "./camera";
import { lineUpTrucks, quietTruckOpacity } from "./convoy";
import { type Drive, forecastHour, headsWest, truckPosition } from "./drive";
import { toMercator } from "./geometry";
import { buildTripHeatGrid, showHeat } from "./heatLayer";
import { createKeepOut } from "./keepOut";
import { areaAround, createLandWeather } from "./landWeather";
import { mapNameBoxes } from "./mapNames";
import { createOverlay } from "./overlay";

/** Puts the wheels just above the widest road. */
const ABOVE_ROAD_PX = 5;
const ROAD_REACH_PX = 8;
const TRUCK_WIDTHS = {
  wide: { chosen: 60, other: 44 },
  small: { chosen: 46, other: 34 },
};
const QUIET_PALENESS = 0.42;
/** While it plays, a finer step of the haze would not be seen. */
const HAZE_STEP_HOURS = 1 / 12;

/** Everything on the map that follows the clock: the haze, the weather drawn on it and the trucks. */
export function createLiveTrip(
  map: MapLibreMap,
  trip: Trip,
  drives: Drive[],
  clock: PlayClock,
  chosenAtFirst: number,
) {
  const grid = buildTripHeatGrid(trip);
  const landWeather = createLandWeather(grid, trip.heatmap.points);
  const roads = drives.map(({ road }) => road.points.map(toMercator));
  const overlay = createOverlay(map);
  const paintTruck = overlay && createTruckPainter(overlay.context);
  const rings = createArrivalRings(map);
  const smallScreen = matchMedia("(max-width: 799px)");
  const departure = drives[0]!.checkpoints[0]!.eta;
  const forecastHourAt = (hour: number) => forecastHour(departure, trip.heatmap.start, hour);

  let chosenIndex = chosenAtFirst;
  let shown = clock.getState();
  let shownHazeHour: number | undefined;
  let hasMoved = false;
  let hasNewNames = true;

  function updateHaze() {
    const hour = forecastHourAt(shown.hour);
    const hazeHour =
      shown.status === "playing" ? Math.round(hour / HAZE_STEP_HOURS) * HAZE_STEP_HOURS : hour;
    if (hazeHour === shownHazeHour) return;
    shownHazeHour = hazeHour;
    showHeat(map, grid, trip, hazeHour);
  }

  /** The names and the roads stay free of weather. */
  function keepRoadsClear(camera: Camera) {
    const keepOut = createKeepOut(areaAround(overlay!.view));
    for (const road of roads) keepOut.addLine(road.map((place) => toPixel(camera, place)), ROAD_REACH_PX);
    for (const box of mapNameBoxes(map)) keepOut.addBox(box);
    landWeather.keepClear(camera, keepOut);
  }

  function paint() {
    if (!overlay) return;
    hasMoved = false;
    const camera = readCamera(map);
    if (landWeather.prepare(camera, overlay.view)) keepRoadsClear(camera);
    overlay.clear();
    landWeather.paint(overlay.context, camera, forecastHourAt(shown.hour), shown.weatherSeconds);
    paintTrucks(camera);
  }

  function paintTrucks(camera: Camera) {
    const hour = clock.canTravel ? shown.hour : 0;
    const widths = smallScreen.matches ? TRUCK_WIDTHS.small : TRUCK_WIDTHS.wide;
    const goesWest = headsWest(drives[0]!);
    const places = drives.map((drive) => placeOnScreen(camera, truckPosition(drive, hour)));
    const trucks = lineUpTrucks(places, chosenIndex, widths.chosen, goesWest);

    const paintOne = (index: number) => {
      const [drive, truck] = [drives[index]!, trucks[index]!];
      const isChosen = index === chosenIndex;
      const opacity = isChosen
        ? 1
        : quietTruckOpacity(truck, hour, drive.arrivalHour, clock.lastArrivalHour);
      if (opacity === 0) return;
      paintTruck!(truck.x, truck.y - ABOVE_ROAD_PX, {
        ...truckStateAt(drive, hour),
        widthPx: isChosen ? widths.chosen : widths.other,
        paleness: isChosen ? 0 : QUIET_PALENESS,
        headsWest: goesWest,
        // Otherwise the same drops would fall around every truck.
        weatherSeconds: shown.weatherSeconds + index * 1.7,
        opacity,
      });
    };
    for (let index = drives.length - 1; index >= 0; index--) {
      if (index !== chosenIndex) paintOne(index);
    }
    paintOne(chosenIndex);
  }

  function handleTime() {
    const before = shown;
    shown = clock.getState();
    updateHaze();
    if (before.status === "playing" && clock.canTravel) openRings(before.hour);
    // The map paints next in this case, and both have to move in the same frame.
    if (map.isMoving()) {
      hasMoved = true;
      map.triggerRepaint();
    } else {
      paint();
    }
  }

  function openRings(hourBefore: number) {
    for (const { arrivalHour, road } of drives) {
      if (hourBefore < arrivalHour && shown.hour >= arrivalHour) rings.open(road.points.at(-1)!);
    }
  }

  const handleMove = () => {
    hasMoved = true;
  };
  const handleMoveEnd = () => {
    hasNewNames = true;
  };
  const handleRender = () => {
    if (hasMoved) paint();
  };
  /** Only now does the map know which names it shows. */
  const handleIdle = () => {
    if (!overlay || !hasNewNames) return;
    hasNewNames = false;
    keepRoadsClear(readCamera(map));
    paint();
  };

  map.on("move", handleMove);
  map.on("moveend", handleMoveEnd);
  map.on("render", handleRender);
  map.on("idle", handleIdle);
  const unsubscribe = clock.subscribe(handleTime);
  updateHaze();
  paint();

  return {
    choose(index: number) {
      if (index === chosenIndex) return;
      chosenIndex = index;
      paint();
    },
    remove() {
      unsubscribe();
      map.off("move", handleMove);
      map.off("moveend", handleMoveEnd);
      map.off("render", handleRender);
      map.off("idle", handleIdle);
      rings.remove();
      overlay?.remove();
    },
  };
}
