import type { Checkpoint } from "../api";
import { type LonLat, milesBetween, pixelsPerMile } from "./geometry";

const GAP_PX = 26;

export type CheckpointDot = { position: LonLat; /** The zoom from which there is room for it. */ minZoom: number };

/**
 * Gives every checkpoint between the two cities the zoom at which its dot has room. A dot that
 * shows stays when the map zooms in further.
 */
export function placeDots(checkpoints: Checkpoint[]): CheckpointDot[] {
  const last = checkpoints.length - 1;
  // The cities come first, as their rings always show. Then every 512th, 256th, 128th and so on,
  // which spreads the dots evenly.
  const order = checkpoints
    .map((_, index) => index)
    .sort((a, b) => evenness(b, last) - evenness(a, last));

  const placed: CheckpointDot[] = [];
  for (const index of order) {
    const { lat, lon } = checkpoints[index]!;
    const position: LonLat = [lon, lat];
    let minZoom = 0;
    for (const other of placed) {
      const roomyZoom = zoomForGap(position, other.position);
      // An earlier dot that only shows when there is room for both is not in the way.
      if (other.minZoom < roomyZoom) minZoom = Math.max(minZoom, roomyZoom);
    }
    placed.push({ position, minZoom });
  }
  return placed.slice(2);
}

const evenness = (index: number, last: number) =>
  index === 0 || index === last ? Infinity : index & -index;

/** The first whole zoom at which two places are far enough apart on the screen. */
function zoomForGap(a: LonLat, b: LonLat): number {
  const pixelsAtZoom0 = milesBetween(a, b) * pixelsPerMile(a[1], 0);
  return Math.max(0, Math.ceil(Math.log2(GAP_PX / pixelsAtZoom0)));
}
