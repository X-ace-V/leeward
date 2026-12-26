import { PAPER, createLayer } from "./canvas";
import { createRange } from "./mountains";
import { mix, smoothstep } from "./noise";
import { createPineRow } from "./pines";
import { createRoad } from "./road";
import { drawEndless } from "./sprites";
import { type Lettering, createTruck } from "./truck";
import { paperWith } from "./veil";
import { createWeather } from "./weather";

/** How far each layer moves while the road moves by one pixel. */
const FAR_PACE = 0.03;
const NEAR_PACE = 0.09;
const PINE_PACE = 0.3;

const SMALL_BELOW = 700;
/** How softly the clear air around the truck begins. */
const MIST_REACH = 34;

export interface ComposedScene {
  /** Draws the scene at a time in seconds, after the truck has driven a distance in CSS pixels. */
  draw(time: number, distance: number): void;
  /** Where the name on the trailer is, in CSS pixels from the corner of the scene. */
  lettering: Lettering;
}

/** Prepares every picture for this size, which takes about a tenth of a second. Drawing is quick. */
export function composeScene(context: CanvasRenderingContext2D, width: number, height: number): ComposedScene {
  const small = width < SMALL_BELOW;
  const ground = height - (small ? 24 : 32);

  // It fills a tablet, and leaves the sky more room as the page grows.
  const share = small ? 0.87 : mix(0.84, 0.6, smoothstep(820, 1440, width));
  const truck = createTruck(Math.min(small ? 420 : 900, width * share), small ? 3.6 : 4, small);
  // A little behind the middle, with open road ahead.
  const left = Math.round((width - truck.width) * 0.42);
  const top = ground - truck.height;
  const hull = truck.hull.map((box) => ({ left: left + box.left, right: left + box.right, top: top + box.top, bottom: top + box.bottom }));

  const far = createRange({
    width: width * 1.35, height: truck.height * 1.08, spacing: small ? 105 : 190, spread: 1.15, roughness: 0.2, ink: 0.42, mist: 0.6, salt: 31,
  });
  const near = createRange({
    width: width * 1.5, height: truck.height * 0.58, spacing: small ? 120 : 230, spread: 2.2, roughness: 0.14, ink: 0.5, mist: 0.6, salt: 5,
  });
  const pines = createPineRow(small ? 50 : 96, small ? 3 : 3.5, small ? 26 : 34, 0.35);
  // Finer letters than the truck's, so that the land stays behind it.
  const road = createRoad(width, height - ground + 12, small ? 3.4 : 3.8, small ? 104 : 168);
  const weather = createWeather({ width, small, hull, left, right: left + truck.width, roof: hull[0]!.top, floor: ground - 6 });
  const clearing = createClearing(left, top, truck.width, width, height);

  function draw(time: number, distance: number) {
    const verge = ground - 8;
    context.clearRect(0, 0, width, height);
    drawEndless(context, far, ground - far.height, distance * FAR_PACE, width);
    drawEndless(context, near, verge - near.height, distance * NEAR_PACE, width);
    pines.draw(context, verge - 2, distance * PINE_PACE, width);
    road.drawVerge(context, ground, distance, width);
    context.drawImage(clearing, 0, 0, width, height);
    weather.draw(context, time);
    road.drawSurface(context, ground, distance, width);
    fadeSides(context, width, height);
    truck.draw(context, left, top, time, distance);
  }

  const { lettering } = truck;
  return { draw, lettering: { ...lettering, left: left + lettering.left, foot: top + lettering.foot } };
}

/** White mist around the truck, so that nothing shows between its wheels, touches its outline or peeps over its roof. */
function createClearing(left: number, top: number, truckWidth: number, width: number, height: number): HTMLCanvasElement {
  const context = createLayer(width, height);
  const density = context.getTransform().a;
  // The box is drawn beside the canvas; only its blurred shadow falls inside.
  context.shadowColor = PAPER;
  context.shadowBlur = MIST_REACH * density;
  context.shadowOffsetX = 2 * width * density;
  context.fillRect(left - 2 * width - MIST_REACH / 2, top - MIST_REACH, truckWidth + MIST_REACH, height);
  return context.canvas;
}

/** The scene ends in the white of the page, not at an edge. */
function fadeSides(context: CanvasRenderingContext2D, width: number, height: number): void {
  const reach = Math.min(width * 0.13, 260);
  for (const [edge, inner] of [[0, reach], [width, width - reach]] as const) {
    const fade = context.createLinearGradient(edge, 0, inner, 0);
    fade.addColorStop(0, paperWith(1));
    fade.addColorStop(0.35, paperWith(0.7));
    fade.addColorStop(1, paperWith(0));
    context.fillStyle = fade;
    context.fillRect(Math.min(edge, inner), 0, reach, height);
  }
}
