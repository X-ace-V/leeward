import { type Grid, asciiLayer, gridFor } from "./ascii";
import { veil } from "./veil";

/** A small finished picture that stands on its bottom line, at the middle of its width. */
export interface Sprite {
  layer: HTMLCanvasElement;
  width: number;
  height: number;
}

/** Gets the grid as well, because lines come out whole only when they lie inside one row or column. */
type SpritePainting = (context: CanvasRenderingContext2D, grid: Grid) => void;

/** Paints with x from the middle to the right and y down from the foot, so upwards is negative. */
export function createSprite(
  width: number,
  height: number,
  cellWidth: number,
  haze: number,
  mist: number,
  paint: SpritePainting,
  drawLines?: SpritePainting,
): Sprite {
  const grid = gridFor(width, height, cellWidth);
  const sprite = { width: grid.columns * grid.cellWidth, height: grid.rows * grid.cellHeight };
  const fromFoot = (painting: SpritePainting) => (context: CanvasRenderingContext2D) => {
    context.translate(sprite.width / 2, sprite.height);
    painting(context, grid);
  };
  const layer = asciiLayer(fromFoot(paint), grid, drawLines && fromFoot(drawLines));
  return { ...sprite, layer: veil(layer, sprite.height, haze, mist) };
}

export function placeSprite(context: CanvasRenderingContext2D, sprite: Sprite, x: number, foot: number): void {
  const top = wholePixels(context, foot - sprite.height);
  context.drawImage(sprite.layer, x - sprite.width / 2, top, sprite.width, sprite.height);
}

/**
 * Visits every place of an endless row that is on screen now. `travelled` is how far the row has moved to the left.
 * A place keeps its number for as long as it is seen, so chance can decide what stands there.
 */
export function eachPlace(
  spacing: number,
  travelled: number,
  width: number,
  margin: number,
  visit: (place: number, x: number) => void,
): void {
  const last = Math.floor((travelled + width + margin) / spacing);
  for (let place = Math.ceil((travelled - margin) / spacing); place <= last; place++) {
    visit(place, place * spacing - travelled);
  }
}

/** Draws a layer that repeats after its own width, moved to the left by `travelled`. */
export function drawEndless(
  context: CanvasRenderingContext2D,
  strip: Sprite,
  top: number,
  travelled: number,
  width: number,
): void {
  eachPlace(strip.width, travelled, width, strip.width, (_, x) => {
    context.drawImage(strip.layer, x, wholePixels(context, top), strip.width, strip.height);
  });
}

/** The nearest place that keeps letters sharp. Only for what moves fast or not at all: slow layers would visibly step. */
export function wholePixels(context: CanvasRenderingContext2D, value: number): number {
  const density = context.getTransform().a;
  return Math.round(value * density) / density;
}
