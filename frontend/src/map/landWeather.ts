import type { Heatmap } from "../api";
import { mix, randomAt, smoothstep } from "../scene/noise";
import { fadeInAndOut, INK, paintCurl, paintDash, paintFlake } from "../truck/weatherMarks";
import type { Box, Pixel } from "./boxes";
import { type Camera, fromPixel, toPixel } from "./camera";
import { cellAt, type HeatGrid } from "./heatGrid";
import { LAST_FORECAST_HOUR } from "./heatLayer";
import { levelOf, presenceOf, spreadSpots, type WeatherSpot } from "./weatherSpots";

/** Spots are ready this far beyond the edges, so that moving the map does not need new ones at once. */
const SPARE_PX = 160;
/** A gust is larger than a flake, so it needs more room. */
const CURL_EXTRA_ZOOMS = 1.3;

type HeatPoint = Heatmap["points"][number];

type LandSpot = WeatherSpot & {
  point: HeatPoint;
  /** Weaker towards the edge of the haze. */
  strength: number;
  /** The higher, the worse the weather must be before something is drawn here. */
  shyness: number;
  isBlocked: boolean;
};

/** The parts of the screen where no weather may be drawn. */
export type KeepOut = { has(place: Pixel): boolean };

/** Flakes, drops and gusts on the haze: the cause of the risk, and more of them where it is worse. */
export function createLandWeather(grid: HeatGrid, points: HeatPoint[]) {
  let spots: LandSpot[] = [];
  let level: number | undefined;
  /** The land for which the spots are ready. */
  let covered: Land | undefined;

  function spread(camera: Camera, view: Box) {
    const area = areaAround(view);
    level = levelOf(camera);
    covered = landIn(camera, area);
    spots = spreadSpots(camera, area).flatMap((spot) => {
      const cell = cellAt(grid, spot);
      const point = cell === undefined ? undefined : points[grid.nearestPoints[cell]!];
      if (!point || !point.risks.some((risk) => risk > 0)) return [];
      const strength = grid.strengths[cell!]!;
      return { ...spot, point, strength, shyness: randomAt(spot.seed, 1), isBlocked: false };
    });
  }

  return {
    /** Prepares the spots for what is in view, if those that it has do not cover it. */
    prepare(camera: Camera, view: Box): boolean {
      if (level === levelOf(camera) && covered && isWithin(landIn(camera, view), covered)) return false;
      spread(camera, view);
      return true;
    },

    keepClear(camera: Camera, keepOut: KeepOut) {
      for (const spot of spots) spot.isBlocked = keepOut.has(toPixel(camera, spot));
    },

    paint(context: CanvasRenderingContext2D, camera: Camera, forecastHour: number, seconds: number) {
      if (forecastHour > LAST_FORECAST_HOUR) return;
      const before = Math.floor(forecastHour);
      const share = forecastHour - before;
      const after = Math.min(before + 1, LAST_FORECAST_HOUR);
      context.lineCap = "round";
      for (const spot of spots) {
        const { risks, causes } = spot.point;
        const [riskBefore, riskAfter] = [risks[before]!, risks[after]!];
        if (spot.isBlocked || (riskBefore === 0 && riskAfter === 0)) continue;
        if (causes[before] === causes[after]) {
          paintSpot(context, camera, spot, causes[before]!, mix(riskBefore, riskAfter, share), seconds);
        } else {
          // One kind of weather goes while the other comes.
          paintSpot(context, camera, spot, causes[before]!, riskBefore * (1 - share), seconds);
          paintSpot(context, camera, spot, causes[after]!, riskAfter * share, seconds);
        }
      }
    },
  };
}

/** The cause is a letter, as in the heat map: w, r, s, or - for none. */
function paintSpot(
  context: CanvasRenderingContext2D,
  camera: Camera,
  spot: LandSpot,
  cause: string,
  risk: number,
  seconds: number,
) {
  if (risk === 0) return;
  const { seed, strength, shyness } = spot;
  const zoom = cause === "w" ? camera.zoom - CURL_EXTRA_ZOOMS : camera.zoom;
  // The wind has few signs, so all of them show from the first risk on.
  const courage = cause === "w" ? smoothstep(0, 1, risk) : smoothstep(0, 0.12, 0.28 + 0.24 * risk - shyness);
  const visible =
    presenceOf(spot, zoom) * courage * smoothstep(0, 0.6, risk) * strength * (0.33 + 0.15 * risk);
  if (visible < 0.02) return;

  const { x, y } = toPixel(camera, spot);
  const life = (seconds * (cause === "r" ? 0.55 : 0.11) + shyness * 7) % 1;
  const opacity = Math.min(visible * fadeInAndOut(life), 1);
  if (cause === "s") {
    const drift = Math.sin(seconds * 0.8 + seed) * 2 - life * 4;
    const radius = 1.6 + 0.37 * risk;
    paintFlake(context, x + drift, y + life * 22 - 11, radius, seed + seconds * 0.2, { ink: INK, opacity });
  } else if (cause === "r") {
    paintDash(context, x - life * 5, y + life * 18 - 9, 5 + risk, 0.9 + 0.12 * risk, { ink: INK, opacity });
  } else {
    paintCurl(context, x + 11 - life * 22, y, 8 + 2 * risk, 1.15, { ink: INK, opacity });
  }
}

/** The area for which spots are prepared. */
export function areaAround({ left, right, top, bottom }: Box): Box {
  return {
    left: left - SPARE_PX,
    right: right + SPARE_PX,
    top: top - SPARE_PX,
    bottom: bottom + SPARE_PX,
  };
}

function landIn(camera: Camera, { left, right, top, bottom }: Box) {
  const northWest = fromPixel(camera, { x: left, y: top });
  const southEast = fromPixel(camera, { x: right, y: bottom });
  return { west: northWest.x, north: northWest.y, east: southEast.x, south: southEast.y };
}

type Land = ReturnType<typeof landIn>;

const isWithin = (inner: Land, outer: Land) =>
  inner.west >= outer.west &&
  inner.east <= outer.east &&
  inner.north <= outer.north &&
  inner.south >= outer.south;
