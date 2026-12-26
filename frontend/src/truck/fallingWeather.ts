import { randomAt } from "../scene/noise";
import { fadeInAndOut, paintDash, paintFlake } from "./weatherMarks";

/** The air around the truck, in the units of its drawing. */
const AIR = { left: -13, width: 86, top: -19, height: 42 };
const FEWEST_DROPS = 5;
const MORE_DROPS = 9;
/** Steps of the golden ratio spread any number of drops evenly. */
const NEXT_DROP = 0.618;

type Fall = {
  /** From 0 to 1. */
  strength: number;
  seconds: number;
  ink: string;
  /** The size of one screen pixel in the units of the drawing. */
  pixel: number;
};

export function paintRain(context: CanvasRenderingContext2D, { ink, pixel, ...fall }: Fall) {
  for (const { x, y, opacity } of dropsAt(fall, 1.5, 0.5, 9)) {
    paintDash(context, x, y, 6.4, 1.25 * pixel, { ink, opacity: opacity * 0.8, edge: 2.15 * pixel });
  }
}

export function paintSnow(context: CanvasRenderingContext2D, { ink, pixel, ...fall }: Fall) {
  for (const { place, x, y, opacity } of dropsAt(fall, 0.3, 0.14, 5)) {
    const isNear = randomAt(place, 2) < 0.55;
    const drift = Math.sin(fall.seconds * 1.3 + place * 2) * 3;
    const radius = (isNear ? 2.1 : 1) * pixel;
    paintFlake(context, x + drift, y, radius, place + fall.seconds * 0.4, {
      ink,
      opacity,
      edge: 2.4 * pixel,
    });
  }
}

/** Every drop falls again and again, each time from another place. */
function dropsAt(
  { strength, seconds }: Pick<Fall, "strength" | "seconds">,
  slowest: number,
  spread: number,
  blownBack: number,
) {
  const count = FEWEST_DROPS + strength * MORE_DROPS;
  return Array.from({ length: Math.ceil(count) }, (_, place) => {
    const falls = seconds * (slowest + randomAt(place) * spread) + randomAt(place, 1);
    const life = falls % 1;
    const across = (place * NEXT_DROP + randomAt(place, 10 + Math.floor(falls)) * 0.1) % 1;
    return {
      place,
      x: AIR.left + across * AIR.width - life * blownBack,
      y: AIR.top + life * AIR.height,
      // The last one is only partly there, so that their number changes without a jump.
      opacity: fadeInAndOut(life) * Math.min(count - place, 1),
    };
  });
}
