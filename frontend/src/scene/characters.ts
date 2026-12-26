/** Chooses the character that looks most like what is painted in a cell. */

import { createContext, pixelsOf, useFont } from "./canvas";

/** Every cell is compared with the characters at this many points. */
export const ACROSS = 4;
export const DOWN = 6;
const POINTS = ACROSS * DOWN;

/** The few characters that even surfaces are made of. */
const SURFACE = ".:+x#@";
/** The characters that lines are drawn with. */
const STROKES = "|/\\-_'.,";
/** The characters for places where light meets dark. */
const EDGES = " .,:'\"-_/\\()dbPY#@";
const CHARACTERS = [...new Set(EDGES + SURFACE + STROKES)];

/** The palest and the usual strength of ink on even surfaces. */
const LEAST_INK = 0.3;
const USUAL_INK = 0.6;
/** Cells with less difference between their lightest and darkest point count as even. */
const EDGE_CONTRAST = 0.3;
/** Where something dark only just reaches into a white cell, a pale speck would be left. */
const SPECK_CONTRAST = 0.08;
/** Lines that only touch the corner of a cell do not count. */
const LEAST_LINE = 0.12;
/** How much a wrong average darkness weighs against a wrong shape. */
const TONE_WEIGHT = 3;

/** Above 1, mixing starts later and ends sooner, which spares surfaces the odd lonely character. */
const DITHER_SPEED = 1.5;
/** The order in which neighbouring cells move on to the next character, spread as evenly as possible. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const HEIGHT_PER_WIDTH = 1.5;

interface Choice {
  letter: string;
  /** How dark the ink is, from 0 to 1. */
  strength: number;
}

export interface Cell {
  /** Darkness from 0 to 1. */
  points: Float32Array;
  mean: number;
  peak: number;
  least: number;
  /** How much of the cell is painted at all, from 0 to 1. */
  cover: number;
  redness: number;
}

/** `data` holds the pixels of a picture that is `columns` cells wide. */
export function readCell(data: Uint8ClampedArray, columns: number, column: number, row: number): Cell {
  const cell: Cell = { points: new Float32Array(POINTS), mean: 0, peak: 0, least: 1, cover: 0, redness: 0 };
  for (let point = 0; point < POINTS; point++) {
    const x = column * ACROSS + (point % ACROSS);
    const y = row * DOWN + Math.floor(point / ACROSS);
    const at = (y * columns * ACROSS + x) * 4;
    const [red, green, blue, alpha] = [data[at]!, data[at + 1]!, data[at + 2]!, data[at + 3]! / 255];
    const darkness = alpha * (1 - (0.3 * red + 0.59 * green + 0.11 * blue) / 255);
    cell.points[point] = darkness;
    cell.mean += darkness / POINTS;
    cell.peak = Math.max(cell.peak, darkness);
    cell.least = Math.min(cell.least, darkness);
    cell.cover += alpha / POINTS;
    cell.redness += (alpha * (red - blue)) / 255 / POINTS;
  }
  return cell;
}

/** Cells that a line runs through show only the line, so that outlines stay clean. */
export function characterFor(surface: Cell, line: Cell | undefined, column: number, row: number): Choice {
  const font = measuredFont();
  if (line && line.mean > LEAST_LINE * line.peak && line.peak > 0.05) {
    return { letter: closestStroke(font.strokes, line.points), strength: line.peak };
  }
  if (surface.peak - surface.least >= EDGE_CONTRAST) return closestEdge(font.edges, surface, font.darkest);
  const isSpeck = surface.least < 0.01 && surface.peak > SPECK_CONTRAST;
  return toneCharacter(isSpeck ? 0 : surface.mean, column, row);
}

/** The character for an even surface, from 0 for paper to 1 for black. */
export function toneCharacter(darkness: number, column: number, row: number): Choice {
  const { surface, darkest } = measuredFont();
  return surfaceCharacter(surface, darkness * darkest, column, row);
}

/**
 * Picks from the ramp by tone, mixing neighbouring characters where one gives way to the next.
 * The strength of the ink then makes up the difference, so the tone itself runs without steps.
 */
export function surfaceCharacter(ramp: Shape[], tone: number, column: number, row: number): Choice {
  if (tone < 0.002) return { letter: " ", strength: 0 };
  const threshold = (DITHER[(row % 4) * 4 + (column % 4)]! + 0.5) / 16;
  const place = ramp.findIndex(({ mean }) => mean * USUAL_INK > tone);
  let shape = ramp[Math.max(0, place - 1)]!;
  if (place < 0) shape = ramp.at(-1)!;
  if (place > 0) {
    const next = ramp[place]!;
    const share = (tone / USUAL_INK - shape.mean) / (next.mean - shape.mean);
    if ((share - 0.5) * DITHER_SPEED + 0.5 > threshold) shape = next;
  }
  return { letter: shape.letter, strength: Math.min(1, Math.max(LEAST_INK, tone / shape.mean)) };
}

/** The stroke that runs through the cell most nearly as the line does, whatever its weight. */
export function closestStroke(strokes: Shape[], line: Float32Array): string {
  let best = " ";
  let bestLikeness = 0;
  for (const { letter, coverage, length } of strokes) {
    let likeness = 0;
    for (let point = 0; point < POINTS; point++) likeness += (line[point]! * coverage[point]!) / length;
    if (likeness > bestLikeness) {
      best = letter;
      bestLikeness = likeness;
    }
  }
  return best;
}

/** The character that puts its ink where the cell is dark. */
function closestEdge(shapes: Shape[], { points, peak, least }: Cell, darkest: number): Choice {
  // The light side is pushed lighter, so the edge becomes a clean stroke.
  const power = 1 + 1.6 * (peak - least);
  const wanted = points.map((value) => peak * (value / peak) ** power * darkest);
  const mean = wanted.reduce((sum, value) => sum + value, 0) / POINTS;
  // Pale edges get few dark characters, not many pale ones.
  const strength = Math.max(USUAL_INK, peak);
  let best = " ";
  let bestCost = Infinity;
  for (const shape of shapes) {
    const toneError = mean - strength * shape.mean;
    let cost = TONE_WEIGHT * POINTS * toneError * toneError;
    for (let point = 0; point < POINTS; point++) cost += (wanted[point]! - strength * shape.coverage[point]!) ** 2;
    if (cost < bestCost) {
      best = shape.letter;
      bestCost = cost;
    }
  }
  return { letter: best, strength };
}

export interface Shape {
  letter: string;
  /** How much ink the character puts at each point, from 0 to 1. */
  coverage: Float32Array;
  mean: number;
  /** The length of the coverage as a vector. */
  length: number;
}

interface Font {
  /** From the lightest to the darkest. */
  surface: Shape[];
  strokes: Shape[];
  edges: Shape[];
  /** The mean of the darkest character: black paint cannot come out darker. */
  darkest: number;
}

let font: Font | undefined;

/** Measures the font that this computer really uses. */
function measuredFont(): Font {
  if (font) return font;
  const shapes = CHARACTERS.map(measureShape);
  const oneOf = (letters: string) => shapes.filter(({ letter }) => letters.includes(letter));
  const surface = oneOf(SURFACE).sort((a, b) => a.mean - b.mean);
  font = { surface, strokes: oneOf(STROKES), edges: oneOf(EDGES), darkest: surface.at(-1)!.mean };
  return font;
}

function measureShape(letter: string): Shape {
  const zoom = 8;
  const width = ACROSS * zoom;
  const context = createContext(width, DOWN * zoom);
  // The points are not square, so the letter is stretched as the cell is.
  context.scale(1, (DOWN * zoom) / (width * HEIGHT_PER_WIDTH));
  useFont(context, width);
  context.fillText(letter, width / 2, (width * HEIGHT_PER_WIDTH) / 2);
  const data = pixelsOf(context);
  const coverage = new Float32Array(POINTS);
  for (let pixel = 0; pixel < data.length / 4; pixel++) {
    const point = Math.floor(pixel / width / zoom) * ACROSS + Math.floor((pixel % width) / zoom);
    coverage[point]! += data[pixel * 4 + 3]! / 255 / (zoom * zoom);
  }
  return {
    letter,
    coverage,
    mean: coverage.reduce((sum, ink) => sum + ink, 0) / POINTS,
    length: Math.hypot(...coverage),
  };
}
