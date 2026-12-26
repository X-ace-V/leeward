/** The surfaces of the truck in shades of grey, in the inches of truckShape. The light comes from the upper right. */

import {
  ARCH,
  ARCH_HOLE,
  BONNET_TOP,
  BUMPER,
  CAB,
  DOOR_GLASS,
  FAIRING_TOP,
  FLOOR,
  HEAT_SHIELD,
  LAMP,
  MIRROR,
  RAIL_TOP,
  SLEEPER_GLASS,
  STACK,
  STEPS,
  TANK,
  TRAILER_TOP,
  TRUCK_FRONT,
  TYRE_RADIUS,
  WINDSCREEN,
  WING,
  type TruckShape,
  box,
  skirtOf,
} from "./truckShape";

type Context = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

/** Everything with a surface. The lines are apart, in contoursOf. */
export function paintBody(context: Context, shape: TruckShape): void {
  paintUnderside(context, shape);
  paintTrailer(context, shape);
  paintStack(context);
  paintCab(context);
  paintWing(context);
  paintGlass(context, shape.simple);
  paintTank(context);
  paintSteps(context);
  fill(context, MIRROR, grey(236));
}

function paintUnderside(context: Context, { axles }: TruckShape): void {
  const [rear = 0, second = 0] = axles;
  // The frame is a steel beam: lit on its upper flange, dark in the web.
  const steel = fade(context, 44, 33, [[0, 120], [0.35, 45], [1, 70]]);
  fill(context, box(-98, 33, 150, 11), steel);
  fill(context, box(178, 33, 20, 11), steel);
  fill(context, box(-62, 42, 56, 7), grey(90));
  fill(context, box(rear - 20, 35, second - rear + 40, 14), fade(context, 49, 35, [[0, 60], [1, 110]]));
}

function paintTrailer(context: Context, { trailerLength, simple, axles }: TruckShape): void {
  const back = -trailerLength;
  const side = box(back, FLOOR, trailerLength, TRAILER_TOP - FLOOR);
  fill(context, side, fade(context, TRAILER_TOP, FLOOR, [[0, 250], [0.4, 242], [0.7, 222], [0.9, 206], [1, 214]]));
  fill(context, box(back, FLOOR, trailerLength, RAIL_TOP - FLOOR), grey(165));
  // It pales towards the rear, so that the eye goes to the tractor.
  fill(context, side, across(context, back, 0, [[0, 255, 0.45], [0.7, 255, 0.1], [1, 255, 0]]));
  if (!simple) fill(context, skirtOf(axles), fade(context, FLOOR, 16, [[0, 196], [0.45, 238], [1, 214]]));
}

function paintStack(context: Context): void {
  fill(context, STACK, across(context, 20, 28, [[0, 165], [0.35, 205], [0.7, 255], [1, 200]]));
  fill(context, HEAT_SHIELD, across(context, 17, 31, [[0, 130], [0.6, 225], [1, 190]]));
}

function paintCab(context: Context): void {
  inside(context, CAB, () => {
    fill(context, CAB, fade(context, 160, 40, [[0, 240], [0.4, 228], [0.6, 214], [0.8, 186], [0.92, 172], [1, 190]]));
    // The sleeper stands back a little, in a deeper tone that falls away to the left.
    fill(context, box(40, 0, 63, 170), across(context, 40, 103, [[0, 20, 0.2], [0.5, 20, 0.15], [1, 20, 0.12]]));
    // The bonnet's side turns under.
    fill(context, box(167, 0, 95, 80), fade(context, 80, 46, [[0, 60, 0], [0.55, 60, 0.3], [1, 60, 0.12]]));
    fill(context, box(236, 0, 20, 80), across(context, 238, 256, [[0, 30, 0], [1, 30, 0.45]]));
    glow(context, FAIRING_TOP, 40);
    glow(context, BONNET_TOP, 17);
  });
}

function paintWing(context: Context): void {
  fill(context, ARCH_HOLE, grey(25));
  inside(context, WING, () => {
    fill(context, WING, fade(context, 62, 22, [[0, 225], [0.35, 178], [1, 120]]));
    glow(context, "M196 52 C206 60 230 63 256 55", 13);
    // Polished edge around the arch.
    stroke(context, ARCH, 9, grey(255));
  });
  fill(context, LAMP, grey(252));
  fill(context, BUMPER, fade(context, 36, 13, [[0, 215], [0.3, 255], [0.6, 180], [0.75, 110], [1, 200]]));
}

function paintGlass(context: Context, simple: boolean): void {
  const glass = fade(context, 112, 90, [[0, 15], [0.6, 25], [1, 80]]);
  const panes = simple ? [DOOR_GLASS, WINDSCREEN] : [DOOR_GLASS, WINDSCREEN, SLEEPER_GLASS];
  for (const pane of panes) fill(context, pane, glass);
  // The sky in the door's window.
  if (!simple) inside(context, DOOR_GLASS, () => stroke(context, "M116 86 L134 114", 5, grey(200)));
}

function paintTank(context: Context): void {
  const metal: Stop[] = [[0, 150], [0.14, 225], [0.3, 255], [0.45, 235], [0.6, 150], [0.76, 75], [0.88, 100], [1, 200]];
  fill(context, TANK, fade(context, 42, 15, metal));
}

function paintSteps(context: Context): void {
  fill(context, STEPS, fade(context, 42, 15, [[0, 175], [1, 215]]));
}

/** One soft shadow on the road, darkest under the tyres. */
export function paintShadow(context: Context, { trailerLength, axles }: TruckShape): void {
  const middle = (TRUCK_FRONT - trailerLength) / 2;
  const reach = (TRUCK_FRONT + trailerLength) / 2;
  fill(context, box(middle - reach * 2, -99, reach * 4, 99), grey(255));
  softEllipse(context, middle, 0, reach * 1.05, 14, 0.42);
  for (const axle of axles) softEllipse(context, axle - 3, 0, TYRE_RADIUS * 1.6, 9, 0.5);
}

function softEllipse(context: Context, x: number, y: number, width: number, height: number, strength: number): void {
  context.save();
  context.translate(x, y);
  context.scale(width, height);
  const soft = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  soft.addColorStop(0, grey(20, strength));
  soft.addColorStop(0.6, grey(20, strength * 0.6));
  soft.addColorStop(1, grey(20, 0));
  context.beginPath();
  context.arc(0, 0, 1, 0, 2 * Math.PI);
  context.fillStyle = soft;
  context.fill();
  context.restore();
}

/** Light on a rounded edge, strongest along the path. */
function glow(context: Context, path: string, width: number): void {
  const layers = 14;
  for (let layer = 1; layer <= layers; layer++) stroke(context, path, (2 * width * layer) / layers, grey(255, 0.14));
}

function grey(light: number, alpha = 1): string {
  return `rgba(${light}, ${light}, ${light}, ${alpha})`;
}

/** Each stop is a place from 0 to 1, a grey from 0 to 255 and, if need be, how solid it is. */
type Stop = [place: number, light: number, alpha?: number];

function fade(context: Context, top: number, bottom: number, stops: Stop[]): CanvasGradient {
  return withStops(context.createLinearGradient(0, top, 0, bottom), stops);
}

function across(context: Context, left: number, right: number, stops: Stop[]): CanvasGradient {
  return withStops(context.createLinearGradient(left, 0, right, 0), stops);
}

function withStops(gradient: CanvasGradient, stops: Stop[]): CanvasGradient {
  for (const [place, light, alpha] of stops) gradient.addColorStop(place, grey(light, alpha));
  return gradient;
}

function inside(context: Context, path: string, paint: () => void): void {
  context.save();
  context.clip(new Path2D(path));
  paint();
  context.restore();
}

function fill(context: Context, path: string, paint: Paint): void {
  context.fillStyle = paint;
  context.fill(new Path2D(path));
}

function stroke(context: Context, path: string, width: number, paint: Paint): void {
  context.strokeStyle = paint;
  context.lineWidth = width;
  context.stroke(new Path2D(path));
}
