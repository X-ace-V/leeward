import { type Box, boxBeside, type Gaps, isInside, isPassedBy, overlaps, type Pixel, type Side } from "./boxes";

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

/** The part of the map that is in view, and what else already has a place there. */
type Space = { frame: Box; taken: Box[] };
export type PlacedCity = { box: Box; side: Side };

/** Without the state or the rest of the address, as "Omaha, NE" is clear enough on a map. */
export const shortPlaceName = (name: string) => name.split(",")[0]!;

/** Puts a city's name on the first side where it fits and the truck never covers it. */
export function placeCityName(
  name: string,
  city: Pixel,
  road: Pixel[],
  space: Space,
): PlacedCity {
  const width = Math.min(name.length * CITY_LETTER_PX, LONGEST_CITY_LINE_PX);
  const boxAt = (side: Side) => boxBeside(city, side, { width, height: CITY_HEIGHT_PX }, CITY_GAPS);
  const isFree = (side: Side) => {
    const box = boxAt(side);
    return (
      hasRoom(box, space) && !isPassedBy(box, road, TRUCK) && !isPassedBy(box, road, ROAD)
    );
  };
  const side = (["below", "right", "left", "above"] as const).find(isFree) ?? "below";
  return { side, box: boxAt(side) };
}

const hasRoom = (box: Box, { frame, taken }: Space) =>
  isInside(box, frame) && !taken.some((other) => overlaps(box, other));
