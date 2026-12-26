import { mix, randomAt, smoothstep } from "./noise";
import { type Point, createStamps } from "./pen";
import { type Sky, exposureAt } from "./sky";

interface Bearing extends Point {
  /** 0 runs to the left, against the truck; from there it turns clockwise. */
  angle: number;
}

/** One line of wind. It sweeps over the truck and rolls up at the end of its path. */
interface Strand {
  /** One place for every STEP pixels. */
  path: Bearing[];
  /** How far along the path it starts to roll up. */
  curlStart: number;
  /** From its head to its tail. */
  length: number;
}

/** Lines that run side by side and roll up one after the other, the innermost first. */
const LINES = 3;
const LINE_INK = [1, 0.72, 0.5];
const LINE_SIZE = [1, 0.86, 0.75];
const STEP = 3;
/** In a tighter curl than this, the letters would make a polygon. */
const LEAST_RADIUS = 6.5;
/** Seconds between two gusts, and how long each needs to pass. */
const GUST_GAP = 2.1;
const GUST_LIFE = 13;
const LETTERS = "~-~--~-";

interface Wind {
  draw(context: CanvasRenderingContext2D, strength: number, time: number): void;
}

export function createWind(sky: Sky): Wind {
  const gap = GUST_GAP * (sky.small ? 1.5 : Math.min(1, 1440 / sky.width));
  const nib = sky.small ? 5 : 5.2;
  const stamp = createStamps("~-", nib);
  const strandsOf = remembered((gust) => Array.from({ length: LINES }, (_, line) => createStrand(gust, line, sky)));
  return {
    draw(context, strength, time) {
      const presence = smoothstep(0.25, 0.75, strength);
      if (presence === 0) return;
      stamp(context, nib, (draw) => {
        for (let gust = Math.ceil((time - GUST_LIFE) / gap); gust * gap <= time; gust++) {
          strandsOf(gust).forEach(({ path, curlStart, length }, line) => {
            const end = (path.length - 1) * STEP;
            const head = ((time - gust * gap) / GUST_LIFE) * (end + length);
            const spacing = nib * LINE_SIZE[line]! * 1.02;
            for (let behind = Math.max(0, Math.ceil((head - end) / spacing)) * spacing; behind < Math.min(length, head); behind += spacing) {
              const { x, y, angle } = bearingAt(path, head - behind);
              const taper = Math.sin(Math.PI * (behind / length) ** 0.7);
              // A line comes out of clear air and goes back into it, also where its path begins and ends.
              const open = smoothstep(0, 90, head - behind) * smoothstep(end, end - 50, head - behind);
              const opacity = presence * LINE_INK[line]! * taper * open * exposureAt({ x, y }, sky);
              if (opacity < 0.02) continue;
              // Waves would give a tight curl teeth.
              const letter = head - behind > curlStart ? "-" : LETTERS[(Math.round(behind / spacing) * 3 + gust) % LETTERS.length]!;
              draw(letter, x, y, angle, opacity, LINE_SIZE[line]! * mix(0.7, 1.1, taper));
            }
          });
        }
      });
    },
  };
}

export function createStrand(gust: number, line: number, sky: Sky): Strand {
  const chance = (salt: number) => randomAt(gust, 200 + salt);
  const size = sky.small ? 0.55 : 1;
  // Golden steps spread the gusts over the whole sky; plain chance would crowd them.
  const lane = (gust * 0.618034 + 0.2) % 1;
  // Each ends further ahead than the last, so that it seldom runs through a curl that is still there.
  const end = mix(0.06, 0.8, (gust * 0.276393 + 0.2) % 1) * sky.width;
  const wave = 6.3 * chance(1);
  const middle = (x: number) => laneAt(x, lane, sky) + 5 * size * Math.sin(x / (130 * size) + wave);

  const roomAbove = (x: number) => middle(x) - 8;
  const roomBelow = (x: number) => lowestAt(x, sky) - middle(x);
  const turn = roomAbove(end) > roomBelow(end) ? 1 : -1;
  const roomAt = turn === 1 ? roomAbove : roomBelow;
  const widest = Math.min(size * mix(26, 40, chance(2)), roomAt(end) / 2.7);

  // Every further line lies on the inside of the curl and ends before it.
  const start = end + size * mix(620, 980, chance(3));
  const last = end + line * widest * 3;
  const inset = line * 9 * size;
  const radius = Math.min(widest * (1 - 0.2 * line), (roomAt(last) - inset) / 2.7);
  const height = (x: number) => middle(x) - turn * inset;
  const path: Bearing[] = [];
  for (let x = start; x > last; ) {
    const angle = Math.atan2(height(x + 4) - height(x - 4), 8);
    path.push({ x, y: height(x), angle });
    x -= STEP * Math.cos(angle);
  }
  const curlStart = path.length * STEP;
  rollUp(path, radius, turn);
  return { path, curlStart, length: size * mix(500, 760, randomAt(gust * LINES + line, 201)) };
}

/** Lanes lie close together over the roof and spread again before and behind the truck. */
function laneAt(x: number, lane: number, { width, floor, left, right, roof, small }: Sky): number {
  const reach = small ? 40 : Math.min(230, width * 0.16);
  const over = smoothstep(left - reach, left + 20, x) * smoothstep(right + reach, right - reach, x);
  return mix(mix(20, floor * 0.55, lane), mix(16, roof - (small ? 14 : 24), lane), over);
}

function lowestAt(x: number, { floor, left, right, roof }: Sky): number {
  return x > left - 40 && x < right ? roof - 12 : floor * 0.72;
}

/** Continues the path into a spiral. The bend grows from nothing, so there is no corner where it starts. */
function rollUp(path: Bearing[], radius: number, turn: number): void {
  let { x, y, angle } = path.at(-1)!;
  for (let turned = 0, along = 0; turned < 1.9 * 2 * Math.PI; along += STEP) {
    const bend = Math.min(1 / LEAST_RADIUS, (Math.min(1, along / (radius * 4)) * (1 + 0.03 * turned * turned)) / radius);
    turned += bend * STEP;
    angle += turn * bend * STEP;
    x -= Math.cos(angle) * STEP;
    y -= Math.sin(angle) * STEP;
    path.push({ x, y, angle });
  }
}

/** Between two places on the path. Whole steps would make the letters stutter. */
function bearingAt(path: Bearing[], distance: number): Bearing {
  const step = Math.min(path.length - 2, Math.floor(distance / STEP));
  const [from, to] = [path[step]!, path[step + 1]!];
  const share = distance / STEP - step;
  return { x: mix(from.x, to.x, share), y: mix(from.y, to.y, share), angle: mix(from.angle, to.angle, share) };
}

/** Keeps the latest few results; every gust is asked for many times and then never again. */
function remembered<Result>(create: (key: number) => Result): (key: number) => Result {
  const results = new Map<number, Result>();
  return (key) => {
    const result = results.get(key) ?? create(key);
    results.set(key, result);
    results.delete(key - 20);
    return result;
  };
}
