import { smoothstep } from "../scene/noise";
import type { Pixel } from "./boxes";

export type PlacedTruck = Pixel & {
  /** How many trucks stand here before it, from 0. It lies between two whole numbers while they part. */
  behind: number;
};

/** Two trucks this near to each other, in widths of the chosen one, go side by side. */
const TOGETHER = 0.45;
const APART = 1.25;
/** How far each stands behind and above the next one, in the same widths. */
const STEP_BACK = 0.17;
const STEP_UP = 0.2;

/** Shares of the whole drive. */
const DEPARTURE_FADE = 0.02;
const ARRIVAL_FADE = { from: 0.012, to: -0.02 };

/** Puts trucks that share a road at the same time side by side. The chosen one keeps its place. */
export function lineUpTrucks(
  places: Pixel[],
  chosenIndex: number,
  chosenWidth: number,
  headsWest: boolean,
): PlacedTruck[] {
  const back = headsWest ? 1 : -1;
  const placedBefore = [places[chosenIndex]!];
  return places.map((place, index) => {
    if (index === chosenIndex) return { ...place, behind: 0 };
    let behind = 0;
    for (const other of placedBefore) {
      const distance = Math.hypot(place.x - other.x, place.y - other.y);
      behind += smoothstep(APART * chosenWidth, TOGETHER * chosenWidth, distance);
    }
    placedBefore.push(place);
    return {
      x: place.x + back * behind * chosenWidth * STEP_BACK,
      y: place.y - behind * chosenWidth * STEP_UP,
      behind,
    };
  });
}

/**
 * How much of a truck that is not the chosen one shows. It fades into the town when it arrives. A
 * third truck in the same place joins only after the start, or they would be a crowd.
 */
export function quietTruckOpacity(
  { behind }: PlacedTruck,
  hour: number,
  arrivalHour: number,
  lastArrivalHour: number,
): number {
  const driven = hour / lastArrivalHour;
  const left = (arrivalHour - hour) / lastArrivalHour;
  const isThird = Math.min(Math.max(behind - 1, 0), 1);
  return (
    smoothstep(ARRIVAL_FADE.to, ARRIVAL_FADE.from, left) *
    (1 - isThird * (1 - smoothstep(0, DEPARTURE_FADE, driven)))
  );
}
