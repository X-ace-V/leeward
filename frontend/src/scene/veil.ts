import { contextOf } from "./canvas";
import { mix, smoothstep } from "./noise";

/**
 * Pales finished characters, from `haze` at the top to nothing left at the foot, over the lowest `mist` share.
 * Paler paint would give fewer characters instead, and break the lines.
 */
export function veil(layer: HTMLCanvasElement, height: number, haze: number, mist: number): HTMLCanvasElement {
  const context = contextOf(layer);
  const air = context.createLinearGradient(0, 0, 0, height);
  for (let step = 0; step <= 12; step++) {
    const share = step / 12;
    air.addColorStop(share, paperWith(mix(haze, 1, mist > 0 ? smoothstep(1 - mist, 1, share) : 0)));
  }
  context.save();
  context.globalCompositeOperation = "source-atop";
  context.fillStyle = air;
  context.fillRect(0, 0, layer.width, height);
  context.restore();
  return layer;
}

export function paperWith(opacity: number): string {
  return `rgb(255 255 255 / ${opacity.toFixed(3)})`;
}

/** Grey paint, from 0 for paper to 1 for black. */
export function ink(darkness: number): string {
  const level = Math.round(255 * (1 - darkness));
  return `rgb(${level} ${level} ${level})`;
}
