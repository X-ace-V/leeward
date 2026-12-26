import { mix } from "../scene/noise";
import { TRUCK_ICON } from "../truckIcon";
import { paintRain, paintSnow } from "./fallingWeather";
import { paintGusts } from "./gusts";
import { strengthsOf, type TruckWeather } from "./truckWeather";
import { INK, PAPER } from "./weatherMarks";

export type TruckLook = {
  /** From the back of the trailer to the front of the cab. */
  widthPx: number;
  weather: TruckWeather;
  /** The share of its road that the truck has driven. It turns the wheels. */
  progress: number;
  /** From 0 to 1. */
  roofSnow: number;
  headsWest: boolean;
  /** Moves the weather. Everything stands still while neither this nor the progress changes. */
  weatherSeconds: number;
  /** How far the ink fades to grey, from 0 for the chosen truck to 1. */
  paleness?: number;
  opacity?: number;
};

const INK_LIGHTNESS = [29, 28, 26];
const PALE_LIGHTNESS = 150;
/** The white edge around the truck, on both sides together. */
const EDGE_PX = 3.2;
/** Below this width the turning of the wheels is too small to see. */
const HUBS_FROM_PX = 40;
const HUB = { radius: 0.62, offCentre: 1.35 };
/** Not true to the miles, or a long trip would be a blur. */
const WHEEL_TURNS_PER_DRIVE = 36;
const NODS_PER_DRIVE = 45;
const FULL_TURN = 2 * Math.PI;
const DEEPEST_SNOW = 3.6;
const LEAST_SNOW = 0.3;

/** Paints trucks on one canvas. The place is where the wheels stand, in the middle. */
export function createTruckPainter(context: CanvasRenderingContext2D) {
  const body = new Path2D(TRUCK_ICON.body);
  const cabWindow = new Path2D(TRUCK_ICON.window);
  const wheels = new Path2D(TRUCK_ICON.wheels);

  return function paintTruck(x: number, y: number, look: TruckLook) {
    const { widthPx, progress, weatherSeconds: seconds, paleness = 0, opacity = 1 } = look;
    const { wind, rain, snow } = strengthsOf(look.weather);
    const scale = widthPx / TRUCK_ICON.width;
    const pixel = 1 / scale;
    const ink = paleness ? paleInk(paleness) : INK;
    const air = { seconds, ink, pixel };

    context.save();
    context.globalAlpha = opacity;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.translate(x, y);
    context.scale(look.headsWest ? -scale : scale, scale);
    context.translate(-TRUCK_ICON.width / 2, -TRUCK_ICON.height);

    // Weather falls behind the truck, so that its own drawing stays clean at any size.
    if (wind) paintGusts(context, { strength: wind, ...air }, true);
    if (rain) paintRain(context, { strength: rain, ...air });
    if (snow) paintSnow(context, { strength: snow, ...air });

    context.save();
    leanBody(wind, progress, seconds);
    outline(body, TRUCK_ICON.lineWidth + EDGE_PX * pixel, PAPER);
    context.restore();
    outline(wheels, TRUCK_ICON.wheelGap + EDGE_PX * pixel, PAPER);

    context.save();
    leanBody(wind, progress, seconds);
    fill(body, PAPER);
    outline(body, TRUCK_ICON.lineWidth, ink);
    fill(cabWindow, ink);
    paintRoofSnow(look.roofSnow, ink);
    context.restore();

    fill(wheels, ink);
    outline(wheels, TRUCK_ICON.wheelGap, PAPER);
    if (widthPx >= HUBS_FROM_PX) paintHubs(progress);
    if (wind) paintGusts(context, { strength: wind, ...air }, false);
    context.restore();
  };

  /** The wheels stay on the road, while the body leans away from the wind and nods a little. */
  function leanBody(wind: number, progress: number, seconds: number) {
    const nod = Math.sin(progress * NODS_PER_DRIVE * FULL_TURN) * 0.35 + wind * Math.sin(seconds * 9) * 0.25;
    const lean = wind * (0.13 + 0.035 * Math.sin(seconds * 2.3));
    context.translate(0, TRUCK_ICON.axleY + nod);
    context.transform(1, 0, lean, 1, 0, 0);
    context.translate(0, -TRUCK_ICON.axleY);
  }

  function paintRoofSnow(share: number, ink: string) {
    const depth = share * DEEPEST_SNOW;
    if (depth < LEAST_SNOW) return;
    const snow = roofSnowPath(depth);
    fill(snow, PAPER);
    outline(snow, 1.25, ink);
  }

  function paintHubs(progress: number) {
    const angle = progress * WHEEL_TURNS_PER_DRIVE * FULL_TURN;
    const [across, down] = [Math.cos(angle) * HUB.offCentre, Math.sin(angle) * HUB.offCentre];
    context.beginPath();
    for (const axle of TRUCK_ICON.axles) {
      context.moveTo(axle + across, TRUCK_ICON.axleY + down);
      context.arc(axle + across, TRUCK_ICON.axleY + down, HUB.radius, 0, FULL_TURN);
    }
    context.fillStyle = PAPER;
    context.fill();
  }

  function fill(path: Path2D, colour: string) {
    context.fillStyle = colour;
    context.fill(path);
  }

  function outline(path: Path2D, lineWidth: number, colour: string) {
    context.strokeStyle = colour;
    context.lineWidth = lineWidth;
    context.stroke(path);
  }
}

/** A soft pillow along the roof of the trailer, which hangs over its edges as it grows. */
function roofSnowPath(depth: number): Path2D {
  return new Path2D(
    `M0 2.4 C-1.6 ${1.6 - depth} 5 ${1.2 - depth} 9 ${1 - depth}` +
      ` S19 ${1.8 - depth * 1.15} 24 ${1 - depth} S34.8 ${1.4 - depth} 33 2.4` +
      ` C31.4 ${3 + depth * 0.25} 29 1.9 26 2.3 S20 ${2.4 + depth * 0.35} 16 2.2` +
      ` S8 1.9 5.4 2.5 S0.8 3.4 0 2.4Z`,
  );
}

function paleInk(paleness: number): string {
  const channels = INK_LIGHTNESS.map((ink) => Math.round(mix(ink, PALE_LIGHTNESS, paleness)));
  return `rgb(${channels.join(" ")})`;
}
