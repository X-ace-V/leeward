import { createClouds } from "./clouds";
import { mix, randomAt, smoothNoise, smoothstep, wrap } from "./noise";
import { createStamps } from "./pen";
import { type Sky, exposureAt } from "./sky";
import { createWind } from "./wind";

const CYCLE_SECONDS = 60;

interface Weather {
  draw(context: CanvasRenderingContext2D, time: number): void;
}

/** Each kind from 0 to 1. One is always rising while another fades. */
export function weatherAt(time: number): { wind: number; rain: number; snow: number } {
  const around = (peak: number) => smoothstep(0.1, 0.9, Math.cos(2 * Math.PI * (time / CYCLE_SECONDS - peak)));
  return { wind: around(0.1), rain: around(0.43), snow: around(0.77) };
}

/** Marks that fall and drift. Speeds are in pixels a second. */
interface Fall {
  letters: string;
  /** The width of a letter. */
  nib: number;
  /** Marks for each 1000 pixels of sky. */
  density: number;
  down: number;
  aside: number;
  sway: number;
  opacity: number;
  /** Letters drawn behind each other along the path. */
  length: number;
  salt: number;
}

const FAR_RAIN: Fall = { letters: "|", nib: 4.4, density: 380, down: 170, aside: 62, sway: 0, opacity: 0.4, length: 1, salt: 100 };
const NEAR_RAIN: Fall = { letters: "|", nib: 6, density: 210, down: 250, aside: 92, sway: 0, opacity: 0.62, length: 2, salt: 110 };
const FAR_SNOW: Fall = { letters: ".'.*", nib: 5.4, density: 130, down: 14, aside: 13, sway: 7, opacity: 0.45, length: 1, salt: 120 };
const MIDDLE_SNOW: Fall = { letters: "*+*.", nib: 6.6, density: 80, down: 20, aside: 21, sway: 11, opacity: 0.55, length: 1, salt: 130 };
const NEAR_SNOW: Fall = { letters: "*", nib: 10, density: 34, down: 29, aside: 32, sway: 15, opacity: 0.7, length: 1, salt: 140 };

export function createWeather(sky: Sky): Weather {
  const clouds = createClouds(sky.width, sky.small);
  const windLines = createWind(sky);
  const stamp = createStamps("|*+.'", NEAR_SNOW.nib);
  return {
    draw(context, time) {
      const { wind, rain, snow } = weatherAt(time);
      // They gather when most of the wind has passed, or its lines would run through them.
      clouds.draw(context, smoothstep(0.35, 1, rain + snow * 0.8), time);
      drawFall(context, stamp, FAR_RAIN, rain, time, sky);
      drawFall(context, stamp, FAR_SNOW, snow, time, sky);
      windLines.draw(context, wind, time);
      drawFall(context, stamp, NEAR_RAIN, rain, time, sky);
      drawFall(context, stamp, MIDDLE_SNOW, snow, time, sky);
      drawFall(context, stamp, NEAR_SNOW, snow, time, sky);
    },
  };
}

function drawFall(
  context: CanvasRenderingContext2D,
  stamp: ReturnType<typeof createStamps>,
  fall: Fall,
  strength: number,
  time: number,
  sky: Sky,
): void {
  if (strength === 0) return;
  const count = Math.round((fall.density * sky.width * (sky.small ? 1.5 : 1)) / 1000);
  const across = sky.width + 80;
  const isRain = fall.sway === 0;
  const lean = Math.atan2(fall.aside, fall.down);
  stamp(context, fall.nib, (draw) => {
    for (let index = 0; index < count; index++) {
      const chance = (salt: number) => randomAt(index, fall.salt + salt);
      // The marks come one by one, not all together.
      const presence = smoothstep(chance(1) * 0.7, chance(1) * 0.7 + 0.3, strength);
      if (presence === 0) continue;
      const pace = mix(0.85, 1.15, chance(2));
      const y = wrap(chance(3) * sky.floor + fall.down * pace * time, sky.floor);
      const swing = time * mix(0.35, 0.7, chance(5)) + 6.3 * chance(6);
      const x = wrap(chance(4) * across - fall.aside * pace * time, across) - 40 + fall.sway * Math.sin(swing);
      const curtain = isRain ? smoothstep(0.3, 0.62, smoothNoise((x + 0.35 * y + 26 * time) / 170, 0.5, 1e6, 99)) : 1;
      const opacity = (sky.small ? 1.35 : 1) * fall.opacity * presence * curtain * mix(0.6, 1, chance(7)) * exposureAt({ x, y }, sky);
      if (opacity < 0.02) continue;
      const turn = isRain ? lean : 0.5 * Math.sin(swing);
      const letter = fall.letters[index % fall.letters.length]!;
      for (let step = 0; step < fall.length; step++) {
        const back = step * fall.nib * 1.55;
        draw(letter, x + back * Math.sin(lean), y - back * Math.cos(lean), turn, opacity * (1 - 0.35 * step));
      }
    }
  });
}
