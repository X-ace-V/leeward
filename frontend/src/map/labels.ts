import type { Risk, Route } from "../api";
import { RISK_LEVELS } from "../risk";
import { routeName } from "../wording";
import { type Box, boxBeside, type Gaps, isInside, isPassedBy, overlaps, type Pixel, type Side } from "./boxes";
import { type LonLat, milesBetween } from "./geometry";

/** What the truck covers, seen from the place on the road where it stands. */
const TRUCK: Box = { left: -28, right: 28, top: -29, bottom: -4 };
/** What the chosen road covers, at its widest. */
const ROAD: Box = { left: -7, right: 7, top: -7, bottom: 7 };
/** Enough of a route's points to find a good place for its tag. */
const TAG_CANDIDATES = 150;

export const CITY_FONT_PX = 15;
/** Above a city its name leaves room for the truck. Beside it, the name sits below the wheels. */
export const CITY_GAPS: Gaps = { above: 31, below: 10, left: 13, right: 13, drop: 7 };
const CITY_HEIGHT_PX = 16;
const CITY_LETTER_PX = 8.5;
const LONGEST_CITY_LINE_PX = 150;

export const TAG_HEIGHT_PX = 26;
export const TAG_GAPS: Gaps = { above: 8, below: 8, left: 10, right: 10, drop: 0 };
const TAG_LETTER_PX = 7;
const TAG_ENDS_PX = 28;
const TAG_DOT_PX = 24;

/** The part of the map that is in view, and what else already has a place there. */
type Space = { frame: Box; taken: Box[] };
export type PlacedCity = { box: Box; side: Side };
export type PlacedTag = { box: Box; side: Side; position: LonLat };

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

/** The points of each route, starting with the one that is farthest from the other routes. */
export function tagCandidates(routes: Route[]): LonLat[][] {
  const lines = routes.map(({ points }) => {
    const step = Math.ceil(points.length / TAG_CANDIDATES);
    return points.filter((_, index) => index % step === 0).map(([lat, lon]): LonLat => [lon, lat]);
  });
  return lines.map((line, index) => {
    const others = lines.filter((_, other) => other !== index).flat();
    return line
      .map((position) => ({
        position,
        miles: Math.min(...others.map((other) => milesBetween(position, other))),
      }))
      .filter(({ miles }) => miles > 0)
      .sort((a, b) => b.miles - a.miles)
      .map(({ position }) => position);
  });
}

/** The best free place for a route's tag. There may be none, and the list of routes has it too. */
export function placeTag(
  { worst_risk }: Pick<Route, "worst_risk">,
  index: number,
  candidates: { position: LonLat; pixel: Pixel }[],
  { lines, ...space }: Space & { lines: Pixel[][] },
): PlacedTag | null {
  const size = { width: tagWidth(index, worst_risk), height: TAG_HEIGHT_PX };
  for (const { position, pixel } of candidates) {
    for (const side of ["middle", "above", "below", "left", "right"] as const) {
      const box = boxBeside(pixel, side, size, TAG_GAPS);
      if (hasRoom(box, space) && !lines.some((line) => isPassedBy(box, line, ROAD))) return { box, side, position };
    }
  }
  return null;
}

const hasRoom = (box: Box, { frame, taken }: Space) =>
  isInside(box, frame) && !taken.some((other) => overlaps(box, other));

function tagWidth(index: number, worstRisk: Risk): number {
  const name = routeName(index).length * TAG_LETTER_PX + TAG_ENDS_PX;
  if (worstRisk === 0) return name;
  return name + TAG_DOT_PX + RISK_LEVELS[worstRisk].name.length * TAG_LETTER_PX;
}
