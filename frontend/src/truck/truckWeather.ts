import type { Checkpoint } from "../api";
import { type Drive, truckMile } from "../map/drive";
import { firstIndexAbove } from "../map/geometry";
import { mix, smoothstep } from "../scene/noise";

/** The weather around a truck. It changes gently on the way from one checkpoint to the next. */
export type TruckWeather = Pick<Checkpoint, "wind_mph" | "rain_in_hr" | "snow_in_hr">;

/** How strongly each kind of weather shows on a truck, from 0 to 1. */
export type WeatherStrengths = { wind: number; rain: number; snow: number };

/** Below this, a driver hardly feels the wind. */
const FELT_WIND_MPH = 18;
const FULL_WIND_MPH = 50;
/** With more snow than this, it is too cold to draw rain as well. */
const SNOW_ONLY_IN_HR = 0.1;

/** How far back the snow on the roof reaches, as a share of the drive. */
const ROOF_MEMORY = 0.15;
const ROOF_LOOKS_BACK = 9;
const FULL_ROOF = 3.2;

export function weatherAtMile({ checkpoints, miles }: Drive, mile: number): TruckWeather {
  const next = Math.min(Math.max(firstIndexAbove(mile, miles), 1), miles.length - 1);
  const share = (mile - miles[next - 1]!) / (miles[next]! - miles[next - 1]!);
  const [before, after] = [checkpoints[next - 1]!, checkpoints[next]!];
  const between = (kind: keyof TruckWeather) => mix(before[kind], after[kind], share);
  return {
    wind_mph: between("wind_mph"),
    rain_in_hr: between("rain_in_hr"),
    snow_in_hr: between("snow_in_hr"),
  };
}

/** The square roots keep light rain and snow visible next to heavy ones. */
export function strengthsOf({ wind_mph, rain_in_hr, snow_in_hr }: TruckWeather): WeatherStrengths {
  return {
    wind: smoothstep(FELT_WIND_MPH, FULL_WIND_MPH, wind_mph),
    rain: snow_in_hr > SNOW_ONLY_IN_HR ? 0 : smoothstep(0.01, 0.625, Math.sqrt(rain_in_hr)),
    snow: smoothstep(0.04, 1.46, Math.sqrt(snow_in_hr)),
  };
}

/**
 * How much snow lies on the roof, from 0 to 1: what fell on the last part of the drive. It follows
 * from the hour alone, so that the time can also run backwards.
 */
export function roofSnowAt(drive: Drive, hour: number): number {
  const latest = Math.min(hour, drive.arrivalHour);
  let fallen = 0;
  for (let look = 0; look < ROOF_LOOKS_BACK; look++) {
    const share = look / ROOF_LOOKS_BACK;
    const then = Math.max(0, latest - share * ROOF_MEMORY * drive.arrivalHour);
    const { snow_in_hr } = weatherAtMile(drive, truckMile(drive, then));
    fallen += smoothstep(0.15, 1.2, snow_in_hr) * (1 - share);
  }
  return Math.min(fallen / FULL_ROOF, 1);
}

/** All that can be seen on a truck at one hour of its drive. After the arrival nothing changes any more. */
export function truckStateAt(drive: Drive, hour: number) {
  const mile = truckMile(drive, hour);
  return {
    weather: weatherAtMile(drive, mile),
    progress: mile / drive.miles.at(-1)!,
    roofSnow: roofSnowAt(drive, hour),
  };
}
