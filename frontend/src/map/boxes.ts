export type Pixel = { x: number; y: number };
export type Size = { width: number; height: number };
export type Box = { left: number; right: number; top: number; bottom: number };

/** Where a label sits, seen from the point that it belongs to. */
export type Side = "above" | "below" | "left" | "right";
/** The space between the point and a label on each side. */
export type Gaps = Record<Side, number> & {
  /** How much lower than the point a label on its left or right sits. */
  drop: number;
};

export function boxBeside({ x, y }: Pixel, side: Side, { width, height }: Size, gaps: Gaps): Box {
  let [left, top] = [x - width / 2, y - height / 2 + gaps.drop];
  if (side === "above") top = y - gaps.above - height;
  if (side === "below") top = y + gaps.below;
  if (side === "left") left = x - gaps.left - width;
  if (side === "right") left = x + gaps.right;
  return { left, right: left + width, top, bottom: top + height };
}

export const boxAround = ({ left, right, top, bottom }: Box, reach: number): Box => ({
  left: left - reach,
  right: right + reach,
  top: top - reach,
  bottom: bottom + reach,
});

export const isInside = (box: Box, frame: Box) =>
  box.left >= frame.left &&
  box.right <= frame.right &&
  box.top >= frame.top &&
  box.bottom <= frame.bottom;

export const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Whether something touches the box while it moves along the line. Its own box is around (0, 0). */
export function isPassedBy(box: Box, line: Pixel[], mover: Box): boolean {
  // The same question as whether a single point enters a box that is larger by the mover's size.
  const reach = {
    left: box.left - mover.right,
    right: box.right - mover.left,
    top: box.top - mover.bottom,
    bottom: box.bottom - mover.top,
  };
  return line.some((end, index) => index > 0 && enters(line[index - 1]!, end, reach));
}

/** Whether any part of a straight line lies in the box. */
function enters(start: Pixel, end: Pixel, { left, right, top, bottom }: Box): boolean {
  const [fromX, toX] = sharesWithin(start.x, end.x, left, right);
  const [fromY, toY] = sharesWithin(start.y, end.y, top, bottom);
  return Math.max(fromX, fromY, 0) <= Math.min(toX, toY, 1);
}

/** Between which shares of the way from start to end the value is within the limits. */
function sharesWithin(start: number, end: number, low: number, high: number): [number, number] {
  if (start === end) return start >= low && start <= high ? [-Infinity, Infinity] : [1, 0];
  const shares = [(low - start) / (end - start), (high - start) / (end - start)];
  return [Math.min(...shares), Math.max(...shares)];
}
