import { PAPER, createLayer, driftDensity } from "./canvas";
import { mix, randomAt, smoothNoise, smoothstep } from "./noise";
import { type Point, drawPenLine } from "./pen";
import type { Sprite } from "./sprites";
import { veil } from "./veil";

/** One range of mountains. Lengths are in CSS pixels, darkness is from 0 to 1. */
interface RangeStyle {
  /** At least this wide before it repeats. */
  width: number;
  height: number;
  /** The usual distance between two summits. */
  spacing: number;
  /** How far a mountain reaches to each side for its height. */
  spread: number;
  /** How far the outline strays from a straight slope. */
  roughness: number;
  ink: number;
  /** The share of the height, from the foot up, that is lost in mist. */
  mist: number;
  salt: number;
}

interface Mountain {
  summit: Point;
  /** From the summit down to the foot on each side, and along the ridge that comes towards us. */
  leftSlope: Point[];
  rightSlope: Point[];
  spur: Point[];
}

const SLOPE_STEPS = 48;
const NIB = 4;
/** Between two strokes of the shading, measured downwards. */
const HATCH_GAP = 7;

/** A strip that repeats after its own width. */
export function createRange(style: RangeStyle): Sprite {
  const count = Math.max(3, Math.round(style.width / style.spacing));
  const width = Math.round(count * style.spacing);
  const { height } = style;
  const context = createLayer(width, height, driftDensity());
  const mountains = Array.from({ length: count }, (_, index) => mountainAt(index, width / count, style))
    // Lower mountains stand in front of higher ones.
    .sort((one, other) => one.summit.y - other.summit.y);
  for (const mountain of mountains) {
    // Whatever leaves the layer on one side comes in on the other, so the ends meet.
    for (const shift of [-width, 0, width]) {
      if (mountain.leftSlope.at(-1)!.x + shift > width || mountain.rightSlope.at(-1)!.x + shift < 0) continue;
      context.save();
      context.translate(shift, 0);
      drawMountain(context, mountain, style.ink);
      context.restore();
    }
  }
  return { layer: veil(context.canvas, height, 0, style.mist), width, height };
}

function mountainAt(index: number, spacing: number, { height, spread, roughness, salt }: RangeStyle): Mountain {
  const chance = (more: number) => randomAt(index, salt + more);
  // Every fourth summit rules over its neighbours; equal heights would look like a saw.
  const rise = (height - NIB) * (index % 4 === 0 ? mix(0.88, 1, chance(1)) : mix(0.45, 0.8, chance(1)));
  const summit = { x: (index + 0.5 + 0.5 * (chance(2) - 0.5)) * spacing, y: height - rise };
  const slope = (reach: number, rough: number, part: number) =>
    slopeDown(summit, height, reach * rise * spread, rough, index * 10 + part + salt);
  return {
    summit,
    leftSlope: slope(-mix(0.9, 1.25, chance(3)), roughness, 3),
    rightSlope: slope(mix(0.9, 1.25, chance(4)), roughness, 4),
    spur: slope(mix(0, 0.3, chance(5)), roughness * 2, 5),
  };
}

/** A broken line from the summit to the floor: steep at the top, wide at the foot. */
function slopeDown(summit: Point, floor: number, reach: number, roughness: number, salt: number): Point[] {
  const drop = floor - summit.y;
  return Array.from({ length: SLOPE_STEPS + 1 }, (_, step) => {
    const share = step / SLOPE_STEPS;
    const jag = (smoothNoise(share * 4.5, 0.5, 1000, salt) - 0.5) + 0.35 * (smoothNoise(share * 13, 0.5, 1000, salt + 1) - 0.5);
    const strength = roughness * drop * smoothstep(0, 0.12, share);
    return { x: summit.x + reach * share + jag * strength, y: summit.y + drop * share ** 0.82 + jag * strength * 0.5 };
  });
}

function drawMountain(context: CanvasRenderingContext2D, { leftSlope, rightSlope, spur }: Mountain, ink: number): void {
  const outline = [...leftSlope].reverse().concat(rightSlope);
  context.fillStyle = PAPER;
  const area = new Path2D();
  for (const { x, y } of outline) area.lineTo(x, y);
  context.fill(area);
  drawShading(context, spur, leftSlope, ink);
  drawPenLine(context, spur.slice(0, SLOPE_STEPS * 0.7), { nib: NIB, inkAt: (share) => ink * 0.8 * (1 - share) });
  drawPenLine(context, outline, { nib: NIB * 1.1, inkAt: () => ink });
}

/** Strokes from the ridge down the shaded face, side by side, as an engraver would cut them. */
function drawShading(context: CanvasRenderingContext2D, spur: Point[], slope: Point[], ink: number): void {
  const summit = spur[0]!;
  const foot = slope.at(-1)!;
  let next = summit.y + 2 * HATCH_GAP;
  for (const [step, from] of spur.entries()) {
    if (from.y < next) continue;
    next += HATCH_GAP;
    // Long and short in turn keep the face light.
    const length = mix(0.12, 0.3, randomAt(step, Math.round(summit.x))) * (step % 2 === 0 ? 1.5 : 0.7);
    const to = { x: from.x + (foot.x - summit.x) * length * 0.8, y: from.y + (foot.y - summit.y) * length };
    drawPenLine(context, [from, to], { nib: NIB, inkAt: (share) => ink * 0.8 * (1 - share) });
  }
}
