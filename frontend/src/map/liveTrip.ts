import type { MapLibreMap } from "maplibre-gl";

import type { Trip } from "../api";
import { FORECAST_HOURS, type PlayClock, type PlayState } from "../playClock";
import { createTruckPainter } from "../truck/truckPainter";
import { truckStateAt } from "../truck/truckWeather";
import { createArrivalRings } from "./arrivalRings";
import { type Drive, forecastHour, headsWest, truckPosition } from "./drive";
import type { GlowPiece } from "./glow";
import { lightGlow, setGlowVisible } from "./glowLayer";
import { createOverlay } from "./overlay";

/** Puts the wheels just above the widest road. */
const ABOVE_ROAD_PX = 5;
const TRUCK_WIDTH = { wide: 60, small: 46 };

/** Everything on the map that follows the clock: the glow along the roads and the truck on the recommended route. */
export function createLiveTrip(
  map: MapLibreMap,
  trip: Trip,
  drives: Drive[],
  glow: GlowPiece[],
  clock: PlayClock,
) {
  const overlay = createOverlay(map);
  const paintTruck = overlay && createTruckPainter(overlay.context);
  const rings = createArrivalRings(map);
  const smallScreen = matchMedia("(max-width: 799px)");
  const recommended = drives[0]!;
  const departure = recommended.checkpoints[0]!.eta;

  let shown = clock.getState();
  let litHour: number | undefined;
  let isGlowVisible = false;
  let hasMoved = false;

  function updateGlow() {
    if (isGlowVisible !== hasGlow(shown)) {
      isGlowVisible = !isGlowVisible;
      setGlowVisible(map, isGlowVisible);
    }
    const hourToLight = forecastHour(departure, trip.heatmap.start, shown.hour);
    if (!isGlowVisible || hourToLight === litHour) return;
    lightGlow(map, glow, hourToLight, litHour);
    litHour = hourToLight;
  }

  function paint() {
    if (!overlay) return;
    hasMoved = false;
    const hour = clock.canTravel ? shown.hour : 0;
    const { x, y } = map.project(truckPosition(recommended, hour));
    overlay.clear();
    paintTruck!(x, y - ABOVE_ROAD_PX, {
      ...truckStateAt(recommended, hour),
      widthPx: smallScreen.matches ? TRUCK_WIDTH.small : TRUCK_WIDTH.wide,
      headsWest: headsWest(recommended),
      weatherSeconds: shown.weatherSeconds,
    });
  }

  function handleTime() {
    const before = shown;
    shown = clock.getState();
    updateGlow();
    const { arrivalHour, road } = recommended;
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

  /** A map that had to start again has its layers back, but not the light on them. */
  const handleRestart = () => {
    litHour = undefined;
    updateGlow();
  };

  map.on("style.load", handleRestart);
  map.on("move", handleMove);
  map.on("render", handleRender);
  const unsubscribe = clock.subscribe(handleTime);
  setGlowVisible(map, false);
  updateGlow();
  paint();

  return {
    remove() {
      unsubscribe();
      map.off("style.load", handleRestart);
      map.off("move", handleMove);
      map.off("render", handleRender);
      rings.remove();
      overlay?.remove();
    },
  };
}

/**
 * Before and after the drive, only the roads show their risk. The glow is for a moment on the way that
 * the driver looks at, and the forecast has to reach that far.
 */
const hasGlow = ({ status, hour }: PlayState) =>
  (status === "playing" || status === "paused") && hour <= FORECAST_HOURS;
