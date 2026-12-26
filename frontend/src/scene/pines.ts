import { type Grid, gridFor } from "./ascii";
import { mix, randomAt, smoothNoise, smoothstep } from "./noise";
import { createSprite, eachPlace, placeSprite, wholePixels } from "./sprites";
import { ink } from "./veil";

/** Pictures in rising size. Every tree is one of them, so that all keep the same size of letter. */
const PICTURES = 7;

interface PineRow {
  draw(context: CanvasRenderingContext2D, foot: number, travelled: number, width: number): void;
}

export function createPineRow(tallest: number, wantedCellWidth: number, spacing: number, haze: number): PineRow {
  const { cellWidth, cellHeight } = gridFor(1, 1, wantedCellWidth);
  const pictures = Array.from({ length: PICTURES }, (_, index) => {
    const rows = Math.round((tallest * mix(0.42, 1, index / (PICTURES - 1))) / cellHeight);
    const boughs = boughsOf(rows, index);
    const columns = 2 * Math.max(...boughs.flatMap(({ left, right }) => [left, right])) + 2;
    return createSprite(
      columns * cellWidth, (rows + 1) * cellHeight, cellWidth, haze, 0.1,
      (context, grid) => paintNeedles(context, boughs, grid),
      (context, grid) => drawBoughs(context, boughs, grid),
    );
  });
  return {
    draw(context, foot, travelled, width) {
      // Between two screen pixels the needles would flicker.
      eachPlace(spacing, wholePixels(context, travelled), width, tallest, (place, x) => {
        // Small woods with open land between them.
        const wood = smoothstep(0.55, 0.72, smoothNoise(place * 0.21, 0.5, 1e6, 41));
        if (wood < 0.05) return;
        // Trees grow taller towards the middle of a wood.
        const size = Math.min(1, wood * mix(0.3, 1.1, randomAt(place, 43)));
        const picture = pictures[Math.round(size * (PICTURES - 1))]!;
        const aside = wholePixels(context, spacing * (place + 0.5 * (randomAt(place, 44) - 0.5)));
        placeSprite(context, picture, x - spacing * place + aside, foot + 4 * randomAt(place, 45));
      });
    },
  };
}

/** One row of the tree: how many columns it reaches to each side of the trunk. */
interface Bough {
  left: number;
  right: number;
}

/** The tree widens by one column in each row, which gives whole strokes, and draws in again under every tier. */
function boughsOf(rows: number, seed: number): Bough[] {
  const boughs: Bough[] = [];
  let start = 1;
  for (let tier = 0; boughs.length < rows; tier++) {
    const depth = Math.min(rows - boughs.length, tier === 0 ? 3 : 3 + Math.round(randomAt(tier, seed + 50)));
    for (let row = 0; row < depth; row++) {
      const lopsided = row > 0 && randomAt(tier, seed + 60) > 0.6 ? 1 : 0;
      const side = randomAt(tier, seed + 70) > 0.5;
      boughs.push({ left: start + row - (side ? lopsided : 0), right: start + row - (side ? 0 : lopsided) });
    }
    start += 1;
  }
  return boughs;
}

/** The shaded left half is dense, the right half stays almost paper. */
function paintNeedles(context: CanvasRenderingContext2D, boughs: Bough[], { cellWidth, cellHeight }: Grid): void {
  const widest = Math.max(...boughs.map(({ left }) => left)) * cellWidth;
  const shade = context.createLinearGradient(-widest, 0, widest * 0.8, 0);
  shade.addColorStop(0, ink(0.7));
  shade.addColorStop(0.55, ink(0.35));
  shade.addColorStop(1, ink(0.02));
  context.fillStyle = shade;
  boughs.forEach(({ left, right }, row) => {
    const top = (row - boughs.length - 1) * cellHeight;
    context.fillRect(-left * cellWidth, top, (left + right) * cellWidth, cellHeight);
  });
}

function drawBoughs(context: CanvasRenderingContext2D, boughs: Bough[], { cellWidth, cellHeight }: Grid): void {
  context.strokeStyle = ink(0.9);
  context.lineWidth = cellWidth * 0.4;
  boughs.forEach(({ left, right }, row) => {
    const top = (row - boughs.length - 1) * cellHeight;
    context.moveTo(-(left - 1) * cellWidth, top);
    context.lineTo(-left * cellWidth, top + cellHeight);
    context.moveTo((right - 1) * cellWidth, top);
    context.lineTo(right * cellWidth, top + cellHeight);
  });
  context.moveTo(cellWidth * 0.5, -cellHeight);
  context.lineTo(cellWidth * 0.5, 0);
  context.stroke();
}
