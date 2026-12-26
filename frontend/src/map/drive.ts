import type { Checkpoint, Risk, Route } from "../api";
import { firstIndexAbove, interpolate, type LonLat } from "./geometry";
import { measureRoad, pointAtMile, type Road } from "./road";

const HOUR_MS = 3_600_000;

/** The truck's way along one route. Hours count from its departure. */
export type Drive = {
  road: Road;
  checkpoints: Checkpoint[];
  /** The mile and the hour of each checkpoint. */
  miles: number[];
  hours: number[];
  arrivalHour: number;
  stretches: Stretch[];
};

/** A part of the road with the same risk throughout, when the truck gets there. */
export type Stretch = { risk: Risk; fromMile: number; toMile: number };

export function planDrive(route: Route): Drive {
  const { checkpoints } = route;
  const departure = Date.parse(checkpoints[0]!.eta);
  const hours = checkpoints.map(({ eta }) => (Date.parse(eta) - departure) / HOUR_MS);
  return {
    road: measureRoad(route),
    checkpoints,
    miles: checkpoints.map(({ mile }) => mile),
    hours,
    arrivalHour: hours.at(-1)!,
    stretches: riskStretches(checkpoints),
  };
}

/** The first to arrive. In a tie, the better route. */
export function fastestDrive(drives: Drive[]): Drive {
  return drives.reduce((fastest, drive) => (drive.arrivalHour < fastest.arrivalHour ? drive : fastest));
}

/** Each checkpoint speaks for the road halfway to its neighbours, as in the miles by risk. */
export function riskStretches(checkpoints: Checkpoint[]): Stretch[] {
  const stretches: Stretch[] = [];
  checkpoints.forEach(({ mile, risk }, index) => {
    const next = checkpoints[index + 1];
    const toMile = next ? (mile + next.mile) / 2 : mile;
    const last = stretches.at(-1);
    if (last?.risk === risk) last.toMile = toMile;
    else stretches.push({ risk, fromMile: last?.toMile ?? 0, toMile });
  });
  return stretches;
}

/** The checkpoint that speaks for this mile. */
export function checkpointAtMile({ checkpoints, miles }: Drive, mile: number): Checkpoint {
  const after = Math.min(Math.max(firstIndexAbove(mile, miles), 1), miles.length - 1);
  const isNearerToNext = mile >= (miles[after - 1]! + miles[after]!) / 2;
  return checkpoints[isNearerToNext ? after : after - 1]!;
}

/** The truck stays at the end once it has arrived. */
export function truckMile({ hours, miles }: Drive, hour: number): number {
  return interpolate(hour, hours, miles);
}

export function truckPosition(drive: Drive, hour: number): LonLat {
  return pointAtMile(drive.road, truckMile(drive, hour));
}

export function hourAtMile({ hours, miles }: Drive, mile: number): number {
  return interpolate(mile, miles, hours);
}

export const headsWest = ({ road: { points } }: Drive) => points.at(-1)![0] < points[0]![0];

/** The hour of the forecast at an hour of the drive. Most often it lies between two full hours. */
export function forecastHour(departure: string, forecastStart: string, hour: number): number {
  const time = Date.parse(departure) + hour * HOUR_MS;
  return Math.max(0, (time - Date.parse(forecastStart)) / HOUR_MS);
}
