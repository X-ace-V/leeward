import type { Cause, Risk } from "../api";
import { checkpointAtMile, type Drive, truckMile } from "../map/drive";
import { randomAt, smoothstep } from "../scene/noise";
import { fadeInAndOut, INK, paintCurl, paintDash, paintFlake } from "../truck/weatherMarks";

export type LaneMark = { x: number; cause: Cause; risk: Risk };

const STEP_PX = 7;
/** A gust is wider than a drop, so only every few steps have one. */
const STEPS_PER_GUST = 4;
/** The marks fall between these two heights, above the road. */
const SKY = { top: 7, height: 18 };
/** The truck has its own weather, so the marks fade where it is. */
const TRUCK_REACH = { from: 22, to: 38 };

/** Where the marks stand above a lane: evenly over every stretch with a risk, by what causes it. */
export function placeLaneMarks(drive: Drive, xAt: (hour: number) => number): LaneMark[] {
  const [start, end] = [xAt(0), xAt(drive.arrivalHour)];
  const marks: LaneMark[] = [];
  let stepsOfWind = 0;
  for (let x = start + STEP_PX / 2; x < end; x += STEP_PX) {
    const hour = ((x - start) / (end - start)) * drive.arrivalHour;
    const { cause, risk } = checkpointAtMile(drive, truckMile(drive, hour));
    const isBetweenGusts = cause === "wind" && stepsOfWind % STEPS_PER_GUST !== 0;
    stepsOfWind = cause === "wind" ? stepsOfWind + 1 : 0;
    if (cause && !isBetweenGusts) marks.push({ x, cause, risk });
  }
  return marks;
}

export function createLaneWeather(drive: Drive, xAt: (hour: number) => number) {
  const marks = placeLaneMarks(drive, xAt);

  return function paintLaneWeather(context: CanvasRenderingContext2D, seconds: number, truckX: number) {
    marks.forEach(({ x, cause, risk }, place) => {
      const clearance = smoothstep(TRUCK_REACH.from, TRUCK_REACH.to, Math.abs(x - truckX));
      const strength = clearance * (0.4 + 0.12 * risk);
      if (strength === 0) return;
      if (cause === "wind") {
        const sway = Math.sin(seconds * 1.6 + place) * 1.5;
        paintCurl(context, x + 3 + sway, SKY.top + SKY.height * 0.55, 4 + risk, 1.1, { ink: INK, opacity: strength });
        return;
      }
      const life = (seconds * (cause === "rain" ? 0.6 : 0.13) + randomAt(place)) % 1;
      const y = SKY.top + life * SKY.height;
      const style = { ink: INK, opacity: strength * fadeInAndOut(life) };
      if (cause === "rain") paintDash(context, x + 1, y - 3, 5, 1.05, style);
      else paintFlake(context, x + Math.sin(seconds + place) * 1.5, y, 1.8, place + seconds * 0.3, style);
    });
  };
}
