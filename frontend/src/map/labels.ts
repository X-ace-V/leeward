import {
  type Box,
  boxAround,
  boxBeside,
  type Gaps,
  isInside,
  isPassedBy,
  overlaps,
  type Pixel,
  type Side,
} from "./boxes";

/** What the truck covers, seen from the place on the road where it stands. */
const TRUCK: Box = { left: -31, right: 31, top: -37, bottom: -4 };
/** What the chosen road covers, at its widest. */
const ROAD: Box = { left: -7, right: 7, top: -7, bottom: 7 };

export const CITY_FONT_PX = 15;
/** Above a city its name leaves room for the truck. Beside it, the name sits below the wheels. */
export const CITY_GAPS: Gaps = { above: 40, below: 10, left: 13, right: 13, drop: 7 };
const CITY_HEIGHT_PX = 16;
const CITY_LETTER_PX = 8.5;
const LONGEST_CITY_LINE_PX = 150;

export const CAUSE_FONT_PX = 13;
/** On its left or right, a name sits low enough to fit beside a road that climbs or falls. */
export const CAUSE_GAPS: Gaps = { above: 14, below: 14, left: 12, right: 12, drop: 16 };
const CAUSE_HEIGHT_PX = 14;
const CAUSE_LETTER_PX = 7.2;
/** The free space around the name of a cause. */
const CAUSE_AIR_PX = 14;

/** The part of the map that is in view, and what else already has a place there. */
type Space = { frame: Box; taken: Box[] };
export type PlacedCity = { box: Box; side: Side };
/** The index is that of the place beside which the name stands. */
export type PlacedCause = PlacedCity & { index: number };

/** Without the state or the rest of the address, as "Omaha, NE" is clear enough on a map. */
export const shortPlaceName = (name: string) => name.split(",")[0]!;

/** The chosen road, all roads, and the one on which the truck drives, as they lie on the screen. */
export type RoadsOnScreen = { chosen: Pixel[]; all: Pixel[][]; truck: Pixel[] };

/** Puts a city's name on the first side where it fits, off the chosen road and clear of the truck. */
export function placeCityName(name: string, city: Pixel, roads: RoadsOnScreen, space: Space): PlacedCity {
  const width = Math.min(name.length * CITY_LETTER_PX, LONGEST_CITY_LINE_PX);
  const boxAt = (side: Side) => boxBeside(city, side, { width, height: CITY_HEIGHT_PX }, CITY_GAPS);
  const sides = (["below", "right", "left", "above"] as const).filter((side) => hasRoom(boxAt(side), space));
  const offRoad = sides.filter((side) => !isPassedBy(boxAt(side), roads.chosen, ROAD));
  // The truck passes, but the road stays.
  const isClearOfTruck = (side: Side) => !isPassedBy(boxAt(side), roads.truck, TRUCK);
  const side = offRoad.find(isClearOfTruck) ?? offRoad[0] ?? sides[0] ?? "below";
  return { side, box: boxAt(side) };
}

/**
 * Puts the cause of a risk beside the first place on its road where it covers nothing, if there is one.
 * Best is a place that the truck does not pass either, but a road that climbs may not have any.
 */
export function placeCause(
  name: string,
  places: Pixel[],
  roads: RoadsOnScreen,
  { frame, taken }: Space,
): PlacedCause | undefined {
  const size = { width: name.length * CAUSE_LETTER_PX, height: CAUSE_HEIGHT_PX };
  const free = places
    .flatMap((place, index) =>
      (["below", "right", "left", "above"] as const).map((side) => ({
        index,
        side,
        box: boxBeside(place, side, size, CAUSE_GAPS),
      })),
    )
    .filter(
      ({ box }) =>
        hasRoom(boxAround(box, CAUSE_AIR_PX), { frame, taken }) &&
        !roads.all.some((road) => isPassedBy(box, road, ROAD)),
    );
  return free.find(({ box }) => !isPassedBy(box, roads.truck, TRUCK)) ?? free[0];
}

const hasRoom = (box: Box, { frame, taken }: Space) =>
  isInside(box, frame) && !taken.some((other) => overlaps(box, other));
