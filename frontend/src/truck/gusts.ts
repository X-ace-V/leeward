import { smoothstep } from "../scene/noise";
import { strokeMark } from "./weatherMarks";

const SWEEP_STEPS = 40;
const CURL_STEPS = 34;
const CURL_RADIUS = 5.2;
/** How much of its line a gust shows at once. */
const VISIBLE_SHARE = 0.75;

type Point = [x: number, y: number];

/** The way of a gust: it comes from ahead, sweeps over the roof and rolls up behind the truck. */
const GUST = drawGust();

type Gust = {
  isBehind: boolean;
  /** From 0 to 1. Every gust sets off at another moment. */
  start: number;
  drop: number;
  flatness: number;
  opacity: number;
  /** The wind from which this gust joins in. */
  from: number;
};

const GUSTS: Gust[] = [
  { isBehind: false, start: 0, drop: -1.5, flatness: 1, opacity: 0.95, from: 0 },
  { isBehind: true, start: 0.5, drop: 7, flatness: 0.8, opacity: 0.6, from: 0.3 },
  { isBehind: false, start: 0.27, drop: -8.5, flatness: 0.72, opacity: 0.55, from: 0.66 },
];

type Wind = {
  /** From 0 to 1. */
  strength: number;
  seconds: number;
  ink: string;
  /** The size of one screen pixel in the units of the drawing. */
  pixel: number;
};

/** The gusts that pass behind the truck, or those that pass before it. */
export function paintGusts(
  context: CanvasRenderingContext2D,
  { strength, seconds, ink, pixel }: Wind,
  isBehind: boolean,
) {
  for (const gust of GUSTS) {
    if (gust.isBehind !== isBehind) continue;
    const life = (seconds * 0.42 + gust.start) % 1;
    const head = life * (1 + VISIBLE_SHARE);
    const first = Math.floor(shareOf(head - VISIBLE_SHARE) * (GUST.length - 1));
    const last = Math.floor(shareOf(head) * (GUST.length - 1));
    const presence = smoothstep(gust.from, gust.from + 0.15, strength);
    const opacity =
      presence * gust.opacity * smoothstep(0, 0.15, life) * smoothstep(1, 0.82, life);
    if (last - first < 2 || opacity < 0.01) continue;
    context.beginPath();
    for (const [x, y] of GUST.slice(first, last + 1)) context.lineTo(x, y * gust.flatness + gust.drop);
    strokeMark(context, 1.25 * pixel, { ink, opacity, edge: 2.35 * pixel });
  }
}

function drawGust(): Point[] {
  const sweep = Array.from({ length: SWEEP_STEPS + 1 }, (_, step): Point => {
    const share = step / SWEEP_STEPS;
    return [78 - share * 92, -4 - Math.sin(share * Math.PI) * 5 + share * 1.5];
  });
  const [endX, endY] = sweep.at(-1)!;
  const curl = Array.from({ length: CURL_STEPS }, (_, step): Point => {
    const share = (step + 1) / CURL_STEPS;
    const angle = -Math.PI / 2 - share * Math.PI * 2.15;
    const radius = CURL_RADIUS * (1 - share * 0.62);
    return [endX + Math.cos(angle) * radius, endY + CURL_RADIUS + Math.sin(angle) * radius];
  });
  return [...sweep, ...curl];
}

const shareOf = (value: number) => Math.min(Math.max(value, 0), 1);
