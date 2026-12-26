import { type Grid, asciiLayer, gridFor } from "./ascii";
import { RED, createLayer } from "./canvas";
import { mix, randomAt, wrap } from "./noise";
import { drawPenLine } from "./pen";
import { type Sprite, createSprite, drawEndless, eachPlace, placeSprite, wholePixels } from "./sprites";
import { ink, veil } from "./veil";

/** How much of the way from one lane dash to the next is painted. */
const DASH_SHARE = 0.43;
/** The length of a rail from one post to the next, in columns; an even number, like all sprites here. */
const RAIL_COLUMNS = 14;
/** Guard rails stand in runs: one possible run in every group of this many tiles. */
const RAIL_GROUP = 34;

interface Road {
  /** `ground` is where the wheels touch the road. The verge lies behind the truck, the surface under it. */
  drawVerge(context: CanvasRenderingContext2D, ground: number, distance: number, width: number): void;
  drawSurface(context: CanvasRenderingContext2D, ground: number, distance: number, width: number): void;
}

export function createRoad(width: number, depth: number, wantedCellWidth: number, dashSpacing: number): Road {
  const { cellWidth, cellHeight } = gridFor(1, 1, wantedCellWidth);
  const surface = createSurface(width, depth, cellWidth, dashSpacing);
  const verge = cellWidth * 2;
  const railLength = RAIL_COLUMNS * cellWidth;
  const grasses = [0, 1, 2, 3].map((seed) => createGrass(seed, cellWidth * 0.8));
  const rail = createSprite(railLength, cellHeight * 4, cellWidth, 0.4, 0, () => {}, paintRail);
  const marker = createSprite(cellWidth * 4, cellHeight * 5, cellWidth, 0.3, 0, paintMarker);

  return {
    drawVerge(context, ground, driven, width) {
      const distance = wholePixels(context, driven);
      const foot = ground - verge;
      eachPlace(23, distance, width, 40, (place, x) => {
        if (randomAt(place, 61) < 0.6) return;
        placeSprite(context, grasses[place & 3]!, x + 16 * randomAt(place, 62), foot + 2);
      });
      eachPlace(railLength, distance, width, railLength, (place, x) => {
        if (hasRail(place)) placeSprite(context, rail, x, foot + 1);
      });
      eachPlace(2600, distance, width, 40, (_, x) => placeSprite(context, marker, x, foot + 2));
    },
    drawSurface(context, ground, driven, width) {
      drawEndless(context, surface, ground - verge, wholePixels(context, driven), width);
    },
  };
}

function hasRail(tile: number): boolean {
  const group = Math.floor(tile / RAIL_GROUP);
  const place = wrap(tile, RAIL_GROUP);
  const length = Math.round(mix(9, 20, randomAt(group, 63)));
  return randomAt(group, 64) < 0.75 && place < length;
}

function createSurface(width: number, depth: number, cellWidth: number, dashSpacing: number): Sprite {
  const spacing = Math.round(dashSpacing / cellWidth) * cellWidth;
  const length = Math.ceil((width * 1.2) / spacing) * spacing;
  const grid = gridFor(length, depth, cellWidth);
  const row = grid.cellHeight;
  const layer = asciiLayer((context) => {
    context.fillStyle = ink(0.75);
    context.fillRect(0, row * 0.35, length, row * 0.24);
    context.strokeStyle = ink(0.7);
    context.lineWidth = row * 0.26;
    for (let mark = 0; mark < length / 130; mark++) {
      // Small strokes in the running direction, fewer and longer towards us.
      const near = randomAt(mark, 71) ** 0.8;
      const line = Math.floor(mix(1, grid.rows, near));
      const x = randomAt(mark, 72) * (length - 60);
      context.beginPath();
      context.moveTo(x, (line + 0.5) * row);
      context.lineTo(x + mix(6, 44, near * randomAt(mark, 73)), (line + 0.5) * row);
      context.stroke();
    }
    context.fillStyle = ink(0.8);
    for (let x = spacing * 0.3; x < length; x += spacing) {
      context.fillRect(x, row * 3.28, spacing * DASH_SHARE, row * 0.44);
    }
  }, grid);
  const height = grid.rows * row;
  return { layer: veil(layer, height, 0.35, 0.6), width: length, height };
}

/** Blades of grass. The passing air bends every one backwards. */
function createGrass(seed: number, nib: number): Sprite {
  const [width, height] = [30, 15];
  const context = createLayer(width, height);
  for (let blade = 0; blade < 5; blade++) {
    const chance = randomAt(blade, seed + 80);
    const foot = { x: 7 + blade * 4.5, y: height };
    const tip = { x: foot.x - 5 * chance, y: height - mix(3, 9, chance) };
    drawPenLine(context, [foot, tip], { nib, inkAt: () => 0.4 });
  }
  return { layer: context.canvas, width, height };
}

/** Two level beams on a post, each in the middle of a row or column, so that they come out as whole lines. */
function paintRail(context: CanvasRenderingContext2D, { cellWidth, cellHeight: row }: Grid): void {
  context.fillStyle = ink(0.8);
  context.fillRect(cellWidth * 0.3, -row * 2.4, cellWidth * 0.4, row * 2.4);
  for (const beam of [3.5, 2.5]) {
    context.fillRect(-RAIL_COLUMNS * cellWidth, -row * (beam + 0.16), 2 * RAIL_COLUMNS * cellWidth, row * 0.32);
  }
}

function paintMarker(context: CanvasRenderingContext2D, { cellWidth, cellHeight: row }: Grid): void {
  context.fillStyle = ink(0.8);
  context.fillRect(0, -row * 5, cellWidth, row * 5);
  context.fillStyle = RED;
  context.fillRect(0, -row * 4, cellWidth, row);
}
