import { createLayer, inkOf, screenDensity, useFont } from "./canvas";
import { mix } from "./noise";

/** Letters closer together than their own width join into one line. */
const LINE_SPACING = 0.9;

export interface Point {
  x: number;
  y: number;
}

/** Turns places in a drawing into CSS pixels. The drawing's y grows upwards. */
export interface Frame {
  left: number;
  ground: number;
  scale: number;
}

interface Stroke {
  /** The width of its letters in CSS pixels. */
  nib: number;
  /** From 0 for paper to 1 for full ink, at any share of the way from its start to its end. */
  inkAt(share: number): number;
}

/** Draws one letter around (x, y), turned clockwise by the angle. Its size is a share of the nib. */
type DrawLetter = (letter: string, x: number, y: number, angle: number, opacity?: number, size?: number) => void;

function withLetters(context: CanvasRenderingContext2D, nib: number, paint: (draw: DrawLetter) => void): void {
  context.save();
  useFont(context, nib);
  paint(turning(context, (letter) => context.fillText(letter, 0, 0)));
  context.restore();
}

/** Letters as ready pictures, for the many that turn in every frame. As text, each new angle and size would stall the graphics card. */
export function createStamps(letters: string, nib: number): typeof withLetters {
  const side = nib * 2.5;
  const sheet = createLayer(side * letters.length, side, 2 * screenDensity());
  sheet.fillStyle = inkOf(1);
  withLetters(sheet, nib, (draw) => [...letters].forEach((letter, place) => draw(letter, (place + 0.5) * side, side / 2, 0)));
  const { canvas } = sheet;
  const pixels = canvas.height;
  return (context, wanted, paint) => {
    const size = (side * wanted) / nib;
    context.save();
    paint(turning(context, (letter) => {
      context.drawImage(canvas, letters.indexOf(letter) * pixels, 0, pixels, pixels, -size / 2, -size / 2, size, size);
    }));
    context.restore();
  };
}

/** Sets the matrix directly for each letter, which is much quicker than saving and restoring. */
function turning(context: CanvasRenderingContext2D, stamp: (letter: string) => void): DrawLetter {
  const { a, b, c, d, e, f } = context.getTransform();
  return (letter, x, y, angle, opacity = 1, size = 1) => {
    const cos = Math.cos(angle) * size;
    const sin = Math.sin(angle) * size;
    context.globalAlpha = opacity;
    context.setTransform(a * cos + c * sin, b * cos + d * sin, c * cos - a * sin, d * cos - b * sin, a * x + c * y + e, b * x + d * y + f);
    stamp(letter);
  };
}

/** Sets small letters along an SVG path, so that the line has no steps. */
export function drawPenPath(context: CanvasRenderingContext2D, path: string, stroke: Stroke, frame: Frame): void {
  for (const run of path.split(/(?=M)/)) {
    const track = document.createElementNS("http://www.w3.org/2000/svg", "path");
    track.setAttribute("d", run);
    const length = track.getTotalLength();
    const count = letterCount(length * frame.scale, stroke.nib);
    const stops = Array.from({ length: count + 1 }, (_, stop) => {
      const { x, y } = track.getPointAtLength((stop * length) / count);
      return { x: frame.left + x * frame.scale, y: frame.ground - y * frame.scale };
    });
    setLetters(context, stops, stroke);
  }
}

/** The same along straight pieces from point to point. */
export function drawPenLine(context: CanvasRenderingContext2D, points: Point[], stroke: Stroke): void {
  const steps = points.slice(1).map((to, index) => Math.hypot(to.x - points[index]!.x, to.y - points[index]!.y));
  const length = steps.reduce((sum, step) => sum + step, 0);
  const count = letterCount(length, stroke.nib);
  const stops: Point[] = [];
  let passed = 0;
  steps.forEach((step, index) => {
    const [from, to] = [points[index]!, points[index + 1]!];
    for (; (stops.length * length) / count <= passed + step; ) {
      const share = ((stops.length * length) / count - passed) / step;
      stops.push({ x: mix(from.x, to.x, share), y: mix(from.y, to.y, share) });
    }
    passed += step;
  });
  setLetters(context, stops, stroke);
}

function letterCount(length: number, nib: number): number {
  return Math.max(1, Math.round(length / (nib * LINE_SPACING)));
}

/** One letter between every two stops, each turned to follow the line. */
function setLetters(context: CanvasRenderingContext2D, stops: Point[], { nib, inkAt }: Stroke): void {
  withLetters(context, nib, (draw) => {
    for (let number = 1; number < stops.length; number++) {
      const [from, to] = [stops[number - 1]!, stops[number]!];
      const share = (number - 0.5) / (stops.length - 1);
      context.fillStyle = inkOf(inkAt(share) * penPressure(number * nib * LINE_SPACING));
      draw("-", (from.x + to.x) / 2, (from.y + to.y) / 2, Math.atan2(to.y - from.y, to.x - from.x));
    }
  });
}

/** Slow waves that never line up, as when a hand presses more and less. */
function penPressure(along: number): number {
  return 0.88 + 0.08 * Math.sin(along * 0.045) + 0.04 * Math.sin(along * 0.11 + 2);
}

/** Letters on a circle around (0, 0), all with their feet towards the middle. */
export function drawRing(
  context: CanvasRenderingContext2D,
  letters: string,
  { radius, count, nib, inkAt }: { radius: number; count: number; nib: number; inkAt(angle: number): number },
): void {
  withLetters(context, nib, (draw) => {
    for (let number = 0; number < count; number++) {
      const angle = (number / count) * 2 * Math.PI;
      context.fillStyle = inkOf(inkAt(angle));
      draw(letters[number % letters.length]!, Math.cos(angle) * radius, Math.sin(angle) * radius, angle + Math.PI / 2);
    }
  });
}
