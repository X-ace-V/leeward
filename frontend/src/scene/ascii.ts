/** Turns paintings into characters: even surfaces into quiet textures, edges and lines into matching strokes. */

import { PAPER, RED, createContext, createLayer, inkOf, pixelsOf, screenDensity, useFont } from "./canvas";
import { ACROSS, type Cell, DOWN, HEIGHT_PER_WIDTH, characterFor, readCell, toneCharacter } from "./characters";

/** Narrower than this many screen pixels, characters blur into a hatch. */
const LEAST_CELL_PIXELS = 6;
/** How much of a cell a line may cover before the cell's own letter gives way. */
const MOST_CLEARING = 0.42;

/** Draws in CSS pixels, from the top left of the grid. Leave places see-through where the page should show. */
export type Painting = (context: CanvasRenderingContext2D) => void;

export interface Grid {
  columns: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
}

/** What one cell shows. */
interface Character {
  letter: string;
  color: string;
  /** Whether the cell hides what lies behind it. */
  isSolid: boolean;
}

/** Cells are whole screen pixels in size, so every character is equally sharp. */
export function gridFor(width: number, height: number, wantedCellWidth: number): Grid {
  const density = screenDensity();
  const pixels = Math.max(LEAST_CELL_PIXELS, Math.round(wantedCellWidth * density));
  const cellWidth = pixels / density;
  const cellHeight = Math.round(pixels * HEIGHT_PER_WIDTH) / density;
  return { columns: Math.ceil(width / cellWidth), rows: Math.ceil(height / cellHeight), cellWidth, cellHeight };
}

/**
 * Paints, converts and draws in one step. The layer is grid.columns * cellWidth wide in CSS pixels.
 * `drawLines` paints strokes only. Cells under them show nothing else, which keeps outlines crisp.
 */
export function asciiLayer(paint: Painting, grid: Grid, drawLines?: Painting): HTMLCanvasElement {
  const surfaceAt = cellsOf(paint, grid);
  const lineAt = drawLines && cellsOf(drawLines, grid);
  return drawCharacters(grid, (column, row) => {
    const surface = surfaceAt(column, row);
    const line = lineAt?.(column, row);
    const { letter, strength } = characterFor(surface, line, column, row);
    const isRed = (line?.redness ?? 0) + surface.redness > 0.2;
    return { letter, color: isRed ? RED : inkOf(strength), isSolid: letter !== " " || surface.cover > 0.5 };
  });
}

/**
 * Only even tone, without edges, for paintings whose outlines are drawn over it with a pen.
 * Cells that a line of clearing runs through stay empty, so the tone ends cleanly beside it.
 */
export function toneLayer(paint: Painting, clearing: Painting, grid: Grid): HTMLCanvasElement {
  const toneAt = cellsOf(paint, grid);
  const clearingAt = cellsOf(clearing, grid);
  return drawCharacters(grid, (column, row) => {
    const { cover, mean } = toneAt(column, row);
    const isClear = cover < 0.5 || clearingAt(column, row).cover > MOST_CLEARING;
    const { letter, strength } = toneCharacter(isClear ? 0 : mean, column, row);
    return { letter, color: inkOf(strength), isSolid: false };
  });
}

/** The painting with ACROSS x DOWN pixels for each cell, so the canvas itself measures the coverage. */
function cellsOf(paint: Painting, grid: Grid): (column: number, row: number) => Cell {
  const context = createContext(grid.columns * ACROSS, grid.rows * DOWN);
  context.scale(ACROSS / grid.cellWidth, DOWN / grid.cellHeight);
  paint(context);
  const pixels = pixelsOf(context);
  return (column, row) => readCell(pixels, grid.columns, column, row);
}

function drawCharacters(grid: Grid, characterAt: (column: number, row: number) => Character): HTMLCanvasElement {
  const { columns, rows, cellWidth, cellHeight } = grid;
  const context = createLayer(columns * cellWidth, rows * cellHeight);
  useFont(context, cellWidth);
  const characters = Array.from({ length: columns * rows }, (_, place) => {
    const column = place % columns;
    const row = Math.floor(place / columns);
    return { ...characterAt(column, row), left: column * cellWidth, top: row * cellHeight };
  });
  // All the paper comes first, because letters reach a little into the next cells.
  context.fillStyle = PAPER;
  for (const { isSolid, left, top } of characters) if (isSolid) context.fillRect(left, top, cellWidth, cellHeight);
  for (const { letter, color, left, top } of characters) {
    if (letter === " ") continue;
    context.fillStyle = color;
    context.fillText(letter, left + cellWidth / 2, top + cellHeight / 2);
  }
  return context.canvas;
}
