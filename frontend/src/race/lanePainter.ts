import type { Risk } from "../api";
import { type Drive, hourAtMile } from "../map/drive";
import type { PlayState } from "../playClock";
import { RISK_LEVELS } from "../risk";
import { createTruckPainter } from "../truck/truckPainter";
import { truckStateAt } from "../truck/truckWeather";
import { createLaneWeather } from "./laneWeather";
import type { TimeTrack } from "./timeTrack";

/** The canvas reaches this far beyond the track, for the truck and its weather at both ends. */
const MARGIN_PX = 29;
const ROAD_Y = 33;
const TRUCK_Y = ROAD_Y - 2;
const TRUCK_WIDTH_PX = 38;
const QUIET_PALENESS = 0.35;
/** The roads on the map in small. */
const WIDTH_SHARE = 0.68;
const OTHER_WIDTH_SHARE = 0.55;
const TOWN_RADIUS_PX = 3.6;
/** More pixels than this cost much and show nothing. */
const SHARPEST = 2;

const INK = RISK_LEVELS[0].colour;
const PAPER = "#ffffff";
const QUIET_ROAD = "#918d85";
const QUIET_TOWN = "#8a867e";

export type LaneMoment = Pick<PlayState, "hour" | "weatherSeconds"> & { isChosen: boolean };

/** Draws one route as a straight road, as long as its drive takes. Null where the browser cannot draw. */
export function createLanePainter(canvas: HTMLCanvasElement, drive: Drive, track: TimeTrack) {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const paintTruck = createTruckPainter(context);
  let scale = 1;
  let trackPx = 0;
  let paintWeather = createLaneWeather(drive, () => 0);

  const xAt = (hour: number) => MARGIN_PX + track.shareOf(hour) * trackPx;

  /** Call it before the first painting, and when the size of the canvas has changed. */
  function fit() {
    const { clientWidth, clientHeight } = canvas;
    scale = Math.min(devicePixelRatio, SHARPEST);
    canvas.width = Math.round(clientWidth * scale);
    canvas.height = Math.round(clientHeight * scale);
    trackPx = clientWidth - 2 * MARGIN_PX;
    paintWeather = createLaneWeather(drive, xAt);
  }

  function paint({ hour, weatherSeconds, isChosen }: LaneMoment) {
    context!.setTransform(scale, 0, 0, scale, 0, 0);
    context!.clearRect(0, 0, canvas.width, canvas.height);
    paintRoad(isChosen);
    const truckX = xAt(Math.min(hour, drive.arrivalHour));
    paintWeather(context!, weatherSeconds, truckX);
    paintTruck(truckX, TRUCK_Y, {
      ...truckStateAt(drive, hour),
      widthPx: TRUCK_WIDTH_PX,
      paleness: isChosen ? 0 : QUIET_PALENESS,
      // Time runs to the right, wherever the trip goes.
      headsWest: false,
      weatherSeconds,
    });
  }

  function paintRoad(isChosen: boolean) {
    const widthShare = isChosen ? WIDTH_SHARE : OTHER_WIDTH_SHARE;
    const widthOf = (risk: Risk) => RISK_LEVELS[risk].widthPx * widthShare;
    paintLine(0, drive.arrivalHour, isChosen ? INK : QUIET_ROAD, widthOf(0));
    for (const { risk, fromMile, toMile } of drive.stretches) {
      if (risk === 0) continue;
      paintLine(hourAtMile(drive, fromMile), hourAtMile(drive, toMile), RISK_LEVELS[risk].colour, widthOf(risk));
    }
    for (const hour of [0, drive.arrivalHour]) paintTown(xAt(hour), isChosen ? INK : QUIET_TOWN);
  }

  function paintLine(fromHour: number, toHour: number, colour: string, lineWidth: number) {
    context!.beginPath();
    context!.moveTo(xAt(fromHour), ROAD_Y);
    context!.lineTo(xAt(toHour), ROAD_Y);
    context!.strokeStyle = colour;
    context!.lineWidth = lineWidth;
    context!.stroke();
  }

  function paintTown(x: number, colour: string) {
    context!.beginPath();
    context!.arc(x, ROAD_Y, TOWN_RADIUS_PX, 0, 2 * Math.PI);
    context!.fillStyle = PAPER;
    context!.fill();
    context!.strokeStyle = colour;
    context!.lineWidth = 2;
    context!.stroke();
  }

  return { fit, paint };
}
