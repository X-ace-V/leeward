/**
 * The outlines of the truck. Units are inches, measured from a real truck.
 * x grows to the right from the trailer's nose, y grows upwards from the ground.
 */

import { type Logotype, logotypeAt } from "./logotype";

export interface TruckShape {
  trailerLength: number;
  /** Axle positions, from the back to the front. */
  axles: number[];
  /** Fewer and bolder parts, for when a character covers a lot of truck. */
  simple: boolean;
}

export const LONG_TRUCK: TruckShape = { trailerLength: 420, axles: [-372, -324, -70, -22, 224], simple: false };
export const SHORT_TRUCK: TruckShape = { trailerLength: 236, axles: [-198, -150, -70, -22, 224], simple: true };

export const TRUCK_HEIGHT = 166;
export const TRUCK_FRONT = 268;
export const TYRE_RADIUS = 21;

/** One line of the pen. */
interface Contour {
  path: string;
  /** From 0 for paper to 1 for full ink. */
  ink: number;
  /** The size of its letters, where 1 is the usual one. */
  weight: number;
}

export const TRAILER_TOP = 160;
export const FLOOR = 49;
export const RAIL_TOP = 55;
const SILL = 44;
const STEER = 224;

const BONNET = "L165 90.5 C168 89 172 89 180 88.4 C206 86.6 230 84.5 243 81 C252 78.5 257 74 257 66 V37";
/** One sweep from the back of the sleeper over roof, windscreen and bonnet down to the bumper. */
const PROFILE = `V151 C40 157 43 160 50 160 H86 C116 160 134 137 150 114 ${BONNET}`;
export const CAB = `M40 ${SILL} ${PROFILE} H190 L170 ${SILL} Z`;
export const BONNET_TOP = `M150 114 ${BONNET}`;
export const FAIRING_TOP = "M20 160 H86 C116 160 134 137 150 114";

const WING_TOP = "M178 22 C181 47 197 60 221 61.5 C236 62.3 247 59 252 53";
export const ARCH = `M${STEER - 27} 22 A27 27 0 0 0 ${STEER + 27} 22`;
export const WING = `${WING_TOP} V22 L${STEER + 27} 22 A27 27 0 0 1 ${STEER - 27} 22 Z`;
export const ARCH_HOLE = `${ARCH} Z`;

export const LAMP = "M238 58.5 C244 58.5 248.5 56.5 251.5 53 V46 H244 C240 49 237.5 53 238 58.5 Z";
export const BUMPER = "M249 36 H261 C266 36 268 33 268 29 V20 C268 15.5 265 13 260 13 H254 C253.5 23 252 30 249 36 Z";

export const DOOR_GLASS = "M111 91 V107 Q111 110.5 114.5 110.5 H133 Q135 110.5 136 109 L147.5 91 Z";
export const WINDSCREEN = "M140.5 111.5 H149 L162.5 90.5 H153.5 Z";
export const SLEEPER_GLASS = "M60 93 H80 Q83 93 83 96 V107 Q83 110 80 110 H60 Q57 110 57 107 V96 Q57 93 60 93 Z";
export const MIRROR = "M170 94 H173.5 Q175.5 94 175.5 96 V116 Q175.5 118 173.5 118 H170 Q168 118 168 116 V96 Q168 94 170 94 Z";

export const TANK = "M53 15 H105 Q111 15 111 22 V35 Q111 42 105 42 H53 Q47 42 47 35 V22 Q47 15 53 15 Z";
export const STEPS = "M114 15 H175 C176 26 178 34 181 42 H114 Z";
export const STACK = "M20 44 V157 C20 161 18 163 14 165 L18 171 C25 168 28 164 28 157 V44 Z";
export const HEAT_SHIELD = "M17.5 72 H30.5 V130 H17.5 Z";

/** Everything that hides the landscape behind the truck. */
export function silhouetteOf({ trailerLength, axles, simple }: TruckShape): string {
  const [rear = 0, second = 0] = axles;
  return [
    box(-trailerLength, FLOOR, trailerLength, TRAILER_TOP - FLOOR),
    box(rear - 20, 34, second - rear + 40, 16),
    box(-98, 33, 290, 16),
    CAB,
    WING,
    ARCH_HOLE,
    BUMPER,
    TANK,
    STEPS,
    STACK,
    MIRROR,
    simple ? "" : skirtOf(axles),
  ].join(" ");
}

/** The pen lines, from the back of the drawing to the front. */
export function contoursOf(shape: TruckShape): Contour[] {
  const { simple } = shape;
  const pen = (path: string, ink = 1, weight = 1): Contour => ({ path, ink, weight });
  const main = [
    ...trailerContours(shape),
    pen("M20 72 V44 M28 72 V44 M20 130 V157 C20 161 18 163 14 165 L18 171 C25 168 28 164 28 157 V130", 0.7, 0.9),
    pen("M46 34 H-98 V44 H40", 0.75),
    pen(`M40 ${SILL} ${PROFILE}`, 1, 1.2),
    pen(`M40 ${SILL} H172`, 0.8),
    pen(`M103 ${SILL} V154`, 0.8),
    pen("M103 115.5 H148", 0.6, 0.9),
    pen(DOOR_GLASS, 0.9, 0.9),
    pen(WINDSCREEN, 0.9, 0.9),
    pen("M167 88 V45", 0.7, 0.9),
    pen("M251.5 75 V55", 0.9, 1.1),
    pen(WING_TOP, 0.95),
    pen(ARCH, 1, 1.1),
    pen(LAMP, 0.9, 0.9),
    pen(BUMPER, 1),
    pen(TANK, 0.95),
    pen("M17.5 72 H30.5 M17.5 130 H30.5 M17.5 72 V130 M30.5 72 V130", 0.65, 0.9),
    pen("M114 42 V15 H175 C176 26 178 34 181 42", 0.8, 0.9),
    pen("M121 32 H171 M121 20 H169", 0.7, 1.05),
    pen("M154 108 L168 112 M163 94 L168 97", 0.9, 0.8),
    pen(MIRROR, 0.95, 0.9),
  ];
  if (simple) return main;
  return [
    ...main,
    pen(SLEEPER_GLASS, 0.8, 0.9),
    pen("M107 88 H161", 0.5, 0.8),
    pen("M112 82 H119", 0.95),
    pen("M178 79 H204 M178 74 H202", 0.55, 0.8),
    pen("M62 42.5 V14.5 M96 42.5 V14.5", 0.85, 0.9),
    pen("M-101 46 V12 M-97 46 V12", 0.7, 0.9),
  ];
}

function trailerContours({ trailerLength, axles, simple }: TruckShape): Contour[] {
  const back = -trailerLength;
  const [rear = 0, second = 0] = axles;
  const lines: Contour[] = [
    // Each side is its own stroke, which keeps the corners sharp.
    { path: `M${back} ${FLOOR} V${TRAILER_TOP} M${back} ${TRAILER_TOP} H0 M0 ${TRAILER_TOP} V${FLOOR}`, ink: 0.85, weight: 1 },
    { path: `M${back} ${FLOOR} H0`, ink: 0.95, weight: 1.35 },
    { path: `M${rear - 20} ${FLOOR} V36 M${second + 20} ${FLOOR} V36`, ink: 0.7, weight: 0.9 },
    { path: `M${back} ${RAIL_TOP} H0`, ink: 0.5, weight: 0.9 },
  ];
  const leg = simple ? -112 : -124;
  lines.push(
    { path: `M${leg - 3} ${FLOOR} V10 M${leg + 3} ${FLOOR} V10`, ink: 0.7, weight: 0.9 },
    { path: `M${leg - 9} 8 H${leg + 9}`, ink: 0.9, weight: 1 },
  );
  if (simple) return lines;
  lines.push(
    { path: `M0 ${TRAILER_TOP - 5} H${back}`, ink: 0.35, weight: 0.8 },
    { path: `M${back + 7} ${RAIL_TOP} V${TRAILER_TOP - 5}`, ink: 0.5, weight: 0.8 },
    { path: `M${leg + 5} 24 L${leg + 22} ${FLOOR}`, ink: 0.5, weight: 0.8 },
    { path: skirtOf(axles), ink: 0.55, weight: 0.9 },
    { path: `M${back + 5} ${FLOOR} V22 M${back + 10} ${FLOOR} V22 M${back + 1} 20 H${back + 18}`, ink: 0.6, weight: 0.9 },
  );
  return lines;
}

/** Marker and tail lights: the only red. */
export function lightsOf({ trailerLength, simple }: TruckShape): [x: number, y: number][] {
  const roof: [number, number][] = [[62, 162], [76, 162], [90, 162]];
  const tail: [number, number] = [-trailerLength + 3, 52];
  return simple ? [roof[0]!, roof[2]!, tail] : [...roof, tail, [-trailerLength * 0.5, 52], [-6, 52]];
}

/** Where the name stands: in the middle of the trailer's side. */
export function letteringOf({ trailerLength, simple }: TruckShape): { left: number; foot: number; width: number } {
  const margin = simple ? 10 : 26;
  return { left: margin - trailerLength, foot: simple ? 97 : 86, width: trailerLength - 2 * margin };
}

export function logotypeOf(shape: TruckShape): Logotype {
  const { left, foot, width } = letteringOf(shape);
  return logotypeAt(left, foot, width);
}

/** The boxes that the truck fills, each as its two ends and its top. */
export function hullOf({ trailerLength }: TruckShape): [left: number, right: number, top: number][] {
  return [[-trailerLength, 100, 162], [100, 130, 146], [130, TRUCK_FRONT, 112]];
}

export const skirtOf = (axles: number[]) => {
  const left = (axles[1] ?? 0) + 34;
  return `M${left} ${FLOOR} L${left + 5} 16 H-146 L-140 ${FLOOR} Z`;
};

export function box(left: number, bottom: number, width: number, height: number): string {
  return `M${left} ${bottom} h${width} v${height} h${-width} Z`;
}
