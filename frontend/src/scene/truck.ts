import { type Grid, gridFor, toneLayer } from "./ascii";
import { PAPER, onPixel } from "./canvas";
import { randomAt } from "./noise";
import type { Frame } from "./pen";
import type { Box } from "./sky";
import { FINENESS, drawBody, inInches } from "./truckBody";
import { paintShadow } from "./truckPainting";
import { LONG_TRUCK, SHORT_TRUCK, TRUCK_FRONT, TRUCK_HEIGHT, TYRE_RADIUS, hullOf, letteringOf } from "./truckShape";
import { createWheel } from "./truckWheel";

export interface Lettering {
  left: number;
  foot: number;
  width: number;
}

interface Truck {
  /** From the back of the trailer to the front bumper, and from the ground to the roof, in CSS pixels. */
  width: number;
  height: number;
  /** The boxes that it fills, measured from the same corner. */
  hull: Box[];
  /** The left end, the foot and the width of the name on the trailer, measured from the same corner. */
  lettering: Lettering;
  /** (left, top) is the corner of that box. Distance is how far the truck has driven, in CSS pixels. */
  draw(context: CanvasRenderingContext2D, left: number, top: number, time: number, distance: number): void;
}

/** Room around the drawing, in cells. */
const MARGIN = 3;
const SHADOW_ROWS = 2;
const GLINT_SECONDS = 16;
/** In CSS pixels: from one bump to the next, on average, and how far the body would dip without its dampers. */
const BUMP_SPACING = 420;
const BUMP_DEPTH = 2.6;
/** Where the side of the trailer ends, as a share of the truck's height. */
const GLINT_HEIGHT = 0.67;

export function createTruck(width: number, wantedCellWidth: number, short: boolean): Truck {
  const shape = short ? SHORT_TRUCK : LONG_TRUCK;
  const scale = width / (shape.trailerLength + TRUCK_FRONT);
  const height = TRUCK_HEIGHT * scale;
  const cells = gridFor(1, 1, wantedCellWidth * FINENESS);
  const { cellWidth, cellHeight } = cells;
  const bodyGrid: Grid = {
    ...cells,
    columns: Math.ceil(width / cellWidth) + 2 * MARGIN,
    rows: Math.ceil(height / cellHeight) + MARGIN,
  };
  const frame: Frame = {
    left: MARGIN * cellWidth + shape.trailerLength * scale,
    ground: bodyGrid.rows * cellHeight,
    scale,
  };
  const shadowGrid: Grid = { ...bodyGrid, rows: SHADOW_ROWS };

  const body = drawBody(shape, bodyGrid, frame);
  const shadow = toneLayer(inInches({ ...frame, ground: 0 }, (context) => paintShadow(context, shape)), () => {}, shadowGrid);
  const radius = TYRE_RADIUS * scale;
  const wheel = createWheel(radius, cellWidth / FINENESS, shape.simple);
  const lettering = letteringOf(shape);

  return {
    width,
    height,
    hull: hullOf(shape).map(([back, front, roof]) => ({
      left: (back + shape.trailerLength) * scale,
      right: (front + shape.trailerLength) * scale,
      top: height - roof * scale,
      bottom: height,
    })),
    lettering: {
      left: (lettering.left + shape.trailerLength) * scale,
      foot: height - lettering.foot * scale,
      width: lettering.width * scale,
    },
    draw(context, left, top, time, distance) {
      const bodyLeft = onPixel(left - MARGIN * cellWidth);
      const ground = onPixel(top + height);
      const place = (layer: HTMLCanvasElement, y: number, grid: Grid) =>
        context.drawImage(layer, bodyLeft, y, grid.columns * cellWidth, grid.rows * cellHeight);

      place(shadow, ground, shadowGrid);
      place(body, ground - frame.ground + onPixel(dipAt(distance)), bodyGrid);
      const trailer = shape.trailerLength * scale;
      drawGlint(context, left, top + 3 * cellHeight, trailer, height * GLINT_HEIGHT - 3 * cellHeight, time);
      wheel.roll(distance);
      for (const axle of shape.axles) wheel.draw(context, bodyLeft + frame.left + axle * scale, ground - radius);
    },
  };
}

/** The sky's light sliding back along the side of the trailer. */
function drawGlint(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  time: number,
): void {
  const reach = height * 0.8;
  const middle = left + width + reach - ((time / GLINT_SECONDS) % 1) * (width + 2 * reach);
  const light = context.createLinearGradient(middle - reach, top, middle + reach, top + reach * 0.5);
  light.addColorStop(0, `${PAPER}00`);
  light.addColorStop(0.5, `${PAPER}44`);
  light.addColorStop(1, `${PAPER}00`);
  context.fillStyle = light;
  // The gradient leans, so its light reaches a little past its own ends. Filling only that part saves time.
  const from = Math.max(left, middle - reach * 1.35);
  const to = Math.min(left + width, middle + reach * 1.35);
  if (to > from) context.fillRect(from, top, to - from, height);
}

/**
 * How far the body dips on its springs: once at every bump in the road, then it settles.
 * A steady sway would be so slow that the whole truck jerks from one screen pixel to the next.
 */
export function dipAt(distance: number): number {
  const stretch = Math.floor(distance / BUMP_SPACING);
  const passed = distance - (stretch + 0.6 * randomAt(stretch, 160)) * BUMP_SPACING;
  return passed < 0 ? 0 : BUMP_DEPTH * Math.exp(-passed / 18) * Math.sin(passed / 6);
}
