/** Canvases in CSS pixels, and the ink and letters that everything in the scene is drawn with. */

export const PAPER = "#ffffff";

/** The site's ink colour in even steps, from almost paper to full strength. */
const INK = [29, 28, 26];
const GREY_STEPS = 32;
const FULL_INK = 1 - INK[1]! / 255;
const GREYS = Array.from({ length: GREY_STEPS }, (_, step) => {
  const share = (step + 1) / GREY_STEPS;
  return `rgb(${INK.map((channel) => Math.round(255 - (255 - channel) * share)).join(" ")})`;
});
export const RED = "#a83a28";

const FONT_FAMILY = 'Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", "Courier New", monospace';

/** The site's ink, from 0 for paper to 1 for full strength. */
export function inkOf(strength: number): string {
  const step = Math.min(GREY_STEPS, Math.round((strength / FULL_INK) * GREY_STEPS));
  return GREYS[Math.max(1, step) - 1]!;
}

/** Sizes the font from its real letter width, so the drawing measures the same in any monospace font. */
export function useFont(context: CanvasRenderingContext2D, cellWidth: number): void {
  context.font = `bold 100px ${FONT_FAMILY}`;
  const fontSize = (100 * cellWidth) / context.measureText("M").width;
  context.font = `bold ${fontSize}px ${FONT_FAMILY}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
}

export function pixelsOf(context: CanvasRenderingContext2D): Uint8ClampedArray {
  return context.getImageData(0, 0, context.canvas.width, context.canvas.height).data;
}

/** Screen pixels for each CSS pixel. */
export function screenDensity(): number {
  return Math.min(window.devicePixelRatio || 1, 3);
}

/** Between two screen pixels, all characters would blur. */
export function onPixel(place: number): number {
  return Math.round(place * screenDensity()) / screenDensity();
}

/** For what drifts slowly: on a coarse screen, spare pixels keep lines equally sharp between two of its own. */
export function driftDensity(): number {
  return Math.max(2, screenDensity());
}

/** A canvas in CSS pixels that stays sharp on high-density screens. */
export function createLayer(width: number, height: number, density = screenDensity()): CanvasRenderingContext2D {
  const context = createContext(1, 1);
  resizeLayer(context.canvas, width, height, density);
  return context;
}

export function resizeLayer(canvas: HTMLCanvasElement, width: number, height: number, density = screenDensity()): void {
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  contextOf(canvas).setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
}

export function contextOf(canvas: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
  const context = canvas.getContext("2d", settings);
  if (!context) throw new Error("This browser cannot draw on a canvas.");
  return context;
}

/** Kept off the graphics card, which is slow to read back from and slow to draw thousands of small letters once. */
export function createContext(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return contextOf(canvas, { willReadFrequently: true });
}
