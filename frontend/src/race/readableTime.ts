import type { PlayState } from "../playClock";

/** Steps that people count time in, in hours. */
const STEPS = [1 / 12, 1 / 4, 1 / 2, 1];
/** About three a second while it plays. More could not be read. */
const MOST_STEPS_PER_DRIVE = 45;

/** The step in which the words follow the clock and the arrow keys move it. */
export function readableStep(lastArrivalHour: number): number {
  return STEPS.find((step) => lastArrivalHour / step <= MOST_STEPS_PER_DRIVE) ?? STEPS.at(-1)!;
}

/** The hour that the words tell. It is exact unless the time plays. */
export function readableHour({ status, hour }: PlayState, lastArrivalHour: number): number {
  if (status !== "playing") return hour;
  const step = readableStep(lastArrivalHour);
  return Math.floor(hour / step) * step;
}
