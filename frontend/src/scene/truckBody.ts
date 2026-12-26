import { type Grid, type Painting, toneLayer } from "./ascii";
import { PAPER, RED, createLayer, inkOf, useFont } from "./canvas";
import { type Frame, drawPenPath } from "./pen";
import { paintBody } from "./truckPainting";
import { type TruckShape, contoursOf, lightsOf, logotypeOf, silhouetteOf } from "./truckShape";

/** Smaller letters than the rest of the scene, for more shape. */
export const FINENESS = 0.8;
/** The width of the strip without tone along each line, in cells. */
const CLEARING = 0.8;
/** The name is written in smaller letters still, or they would fray its edges on a phone. */
const LOGOTYPE_FINENESS = 0.7;
/** From one row of them to the next, for each unit of their width. */
const LOGOTYPE_LEADING = 1.2;

/** White paper in the shape of the truck, then its tone, then the lines of the pen. */
export function drawBody(shape: TruckShape, grid: Grid, frame: Frame): HTMLCanvasElement {
  const contours = contoursOf(shape);
  const context = createLayer(grid.columns * grid.cellWidth, grid.rows * grid.cellHeight);
  inInches(frame, () => {
    context.fillStyle = PAPER;
    context.fill(new Path2D(silhouetteOf(shape)));
  })(context);

  const clearing = inInches(frame, (lines) => {
    lines.lineWidth = (CLEARING * grid.cellWidth) / frame.scale;
    for (const { path } of contours) lines.stroke(new Path2D(path));
    lines.fill(new Path2D(logotypeOf(shape).panel));
    const room = (2 * grid.cellWidth) / frame.scale;
    for (const [x, y] of lightsOf(shape)) lines.fillRect(x - room / 2, y - room / 2, room, room);
  });
  const tone = toneLayer(inInches(frame, (picture) => paintBody(picture, shape)), clearing, grid);
  context.drawImage(tone, 0, 0, grid.columns * grid.cellWidth, grid.rows * grid.cellHeight);

  const nib = grid.cellWidth / FINENESS;
  for (const { path, ink, weight } of contours) drawPenPath(context, path, { nib: nib * weight, inkAt: () => ink }, frame);
  useFont(context, grid.cellWidth);
  context.fillStyle = RED;
  for (const [x, y] of lightsOf(shape)) context.fillText("@", frame.left + x * frame.scale, frame.ground - y * frame.scale);
  drawLogotype(context, shape, grid, frame);
  return context.canvas;
}

/** Rows of close letters, cut off sharply at the outline: whole cells would leave the edges ragged at this size. */
function drawLogotype(context: CanvasRenderingContext2D, shape: TruckShape, grid: Grid, { left, ground, scale }: Frame): void {
  const { word, edges } = logotypeOf(shape);
  const area = new Path2D();
  area.addPath(new Path2D(word), new DOMMatrix([scale, 0, 0, -scale, left, ground]));
  const nib = grid.cellWidth * LOGOTYPE_FINENESS;
  const letters = Math.ceil(grid.columns / LOGOTYPE_FINENESS);
  context.save();
  context.clip(area, "evenodd");
  context.fillStyle = inkOf(0.75);
  context.fill(area, "evenodd");
  useFont(context, nib);
  context.fillStyle = inkOf(1);
  for (let y = 0; y < ground; y += nib * LOGOTYPE_LEADING) context.fillText("@".repeat(letters), (letters * nib) / 2, y);
  context.restore();
  drawPenPath(context, edges, { nib, inkAt: () => 1 }, { left, ground, scale });
}

/** Lets a painting use inches, with y upwards from the ground. */
export function inInches({ left, ground, scale }: Frame, paint: Painting): Painting {
  return (context) => {
    context.save();
    context.translate(left, ground);
    context.scale(scale, -scale);
    paint(context);
    context.restore();
  };
}
