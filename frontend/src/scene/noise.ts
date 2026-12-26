/** Repeatable chance and smooth curves, shared by everything in the landscape. */

/** A random number from 0 to 1 that is always the same for the same place. */
export function randomAt(place: number, salt = 0): number {
  let mixed = Math.imul(place ^ Math.imul(salt + 1, 0x27d4eb2f), 0x9e3779b1);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 0x100000000;
}

/** Rises from 0 to 1 between the two edges, without corners. The edges may be given in falling order. */
export function smoothstep(from: number, to: number, value: number): number {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

/** Smooth hills and valleys from 0 to 1. Repeats along x after `period` whole steps. */
export function smoothNoise(x: number, y: number, period: number, salt = 0): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const across = ease(x - column);
  const down = ease(y - row);
  const at = (i: number, j: number) => randomAt(wrap(i, period) + j * 7919, salt);
  const upper = mix(at(column, row), at(column + 1, row), across);
  const lower = mix(at(column, row + 1), at(column + 1, row + 1), across);
  return mix(upper, lower, down);
}

export function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/** The remainder that stays positive to the left of zero. */
export function wrap(value: number, period: number): number {
  return ((value % period) + period) % period;
}

function ease(share: number): number {
  return share * share * share * (share * (share * 6 - 15) + 10);
}
