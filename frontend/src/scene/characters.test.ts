import { expect, test } from "vitest";
import { ACROSS, DOWN, type Shape, closestStroke, surfaceCharacter } from "./characters";

const POINTS = ACROSS * DOWN;

/** Rising and falling lines across a cell, as 0 or 1 for each point. */
const rising: number[] = Array.from({ length: POINTS }, (_, point) => {
  const row = Math.floor(point / ACROSS);
  return point % ACROSS === ACROSS - 1 - Math.floor((row * ACROSS) / DOWN) ? 1 : 0;
});
const falling = rising.map((_, point) => rising[Math.floor(point / ACROSS) * ACROSS + ACROSS - 1 - (point % ACROSS)]!);

function shapeOf(letter: string, drawing: number[]): Shape {
  const mean = drawing.reduce((sum, ink) => sum + ink, 0) / POINTS;
  return { letter, coverage: new Float32Array(drawing), mean, length: Math.hypot(...drawing) };
}

const evenly = (letter: string, ink: number) => shapeOf(letter, new Array<number>(POINTS).fill(ink));

test("a line gets the stroke that runs the same way, however faint it is", () => {
  const strokes = [shapeOf("/", rising), shapeOf("\\", falling)];
  const faint = (line: number[]) => new Float32Array(line.map((ink) => ink * 0.2));
  expect(closestStroke(strokes, faint(rising))).toBe("/");
  expect(closestStroke(strokes, faint(falling))).toBe("\\");
});

test("a surface keeps its tone where one character gives way to the next", () => {
  const ramp = [evenly(".", 0.1), evenly("+", 0.2), evenly("@", 0.4)];
  const used = new Set<string>();
  for (let tone = 0.05; tone < 0.39; tone += 0.01) {
    for (let place = 0; place < 16; place++) {
      const { letter, strength } = surfaceCharacter(ramp, tone, place % 4, Math.floor(place / 4));
      used.add(letter);
      expect(strength * ramp.find((shape) => shape.letter === letter)!.mean).toBeCloseTo(tone, 1);
    }
  }
  expect([...used].sort()).toEqual(["+", ".", "@"]);
});
