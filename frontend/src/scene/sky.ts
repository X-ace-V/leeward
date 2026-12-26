import { smoothstep } from "./noise";
import type { Point } from "./pen";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Sky {
  width: number;
  /** No weather comes lower than this. */
  floor: number;
  /** The truck, which stands in the calm: both ends, its roof, and the boxes that its shape fills. */
  left: number;
  right: number;
  roof: number;
  hull: Box[];
  /** Fewer and bolder marks for phones. */
  small: boolean;
}

/** Over this many pixels the calm around the truck turns into weather. */
const CALM = 4;
const SHELTER_REACH = 26;

/** From 0 in the calm around the truck, and at the edges of the sky, to 1 in the open. */
export function exposureAt({ x, y }: Point, { hull, floor }: Pick<Sky, "hull" | "floor">): number {
  let distance = SHELTER_REACH;
  for (const box of hull) {
    distance = Math.min(distance, Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom)));
  }
  return smoothstep(CALM, SHELTER_REACH, distance) * smoothstep(0, 14, y) * smoothstep(floor, floor - 90, y);
}
