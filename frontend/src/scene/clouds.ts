import { PAPER, createLayer, driftDensity } from "./canvas";
import { mix, randomAt, smoothstep } from "./noise";
import { drawPenLine } from "./pen";
import { type Sprite, eachPlace, placeSprite } from "./sprites";

/** All weather moves to the left, against the truck. */
const CLOUD_SPEED = 7;
const NIB = 4.2;

/** A round head of cloud: its middle, measured from the middle of the base with y upwards, and its radius. */
type Billow = [x: number, y: number, radius: number];

interface CloudShape {
  /** From the back to the front; each hides what lies behind it. */
  billows: Billow[];
  /** Level strokes below: the middle and half the length of each. */
  base: [x: number, reach: number][];
}

const CLOUD_WIDTH = 270;
const CLOUD_HEIGHT = 62;
const BASE = 54;
const CLOUDS: CloudShape[] = [
  {
    billows: [[4, 30, 21], [-26, 20, 21], [36, 15, 21], [-58, 5, 17], [66, 3, 14], [8, 6, 21], [-86, -3, 11], [90, -5, 12]],
    base: [[-62, 44], [48, 66], [10, 34]],
  },
  {
    billows: [[-16, 7, 16], [12, 2, 15], [36, -4, 12], [-44, -5, 11]],
    base: [[-34, 56], [48, 48], [6, 40]],
  },
  {
    billows: [[-34, 24, 24], [-4, 15, 21], [-66, 9, 18], [28, 7, 18], [-40, 2, 20], [56, -2, 14], [-92, -4, 13]],
    base: [[-54, 50], [66, 50], [-8, 40]],
  },
  {
    billows: [[34, 18, 20], [8, 9, 17], [60, 8, 17], [-20, 1, 14], [38, 0, 18], [84, -4, 13], [-44, -5, 11]],
    base: [[44, 56], [-58, 40], [16, 30]],
  },
];

interface CloudRow {
  /** Strength runs from 0 for a clear sky to 1 for a full one. */
  draw(context: CanvasRenderingContext2D, strength: number, time: number): void;
}

export function createClouds(width: number, small: boolean): CloudRow {
  const spacing = small ? 170 : 310;
  const pictures = CLOUDS.map((shape) => createCloud(shape, small ? 0.62 : 1));
  return {
    draw(context, strength, time) {
      if (strength === 0) return;
      context.save();
      eachPlace(spacing, time * CLOUD_SPEED, width, spacing, (place, x) => {
        const chance = randomAt(place, 90);
        context.globalAlpha = smoothstep(chance * 0.5, chance * 0.5 + 0.5, strength);
        const cloud = pictures[place % pictures.length]!;
        placeSprite(context, cloud, x + spacing * 0.25 * chance, cloud.height + (small ? 2 : 18) * randomAt(place, 92));
      });
      context.restore();
    },
  };
}

function createCloud({ billows, base }: CloudShape, size: number): Sprite {
  const width = CLOUD_WIDTH * size;
  const height = CLOUD_HEIGHT * size;
  const context = createLayer(width, height, driftDensity());
  context.translate(width / 2, BASE * size);

  context.save();
  context.beginPath();
  context.rect(-width / 2, -BASE * size, width, BASE * size);
  context.clip();
  for (const [x, y, radius] of billows) drawBillow(context, x * size, -y * size, radius * size);
  context.restore();

  base.forEach(([middle, reach], line) => {
    const y = line === 2 ? 5 * size : 0;
    const ends = [{ x: (middle - reach) * size, y }, { x: (middle + reach) * size, y }];
    drawPenLine(context, ends, { nib: NIB, inkAt: (share) => 0.65 * Math.sin(Math.PI * share) });
  });
  return { layer: context.canvas, width, height };
}

function drawBillow(context: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fillStyle = PAPER;
  context.fill();
  // The line swells over the top and runs out inside the cloud.
  drawArc(context, x, y, radius, 0.95, 2.12, (share) => 0.85 * Math.min(1, 5 * share, 3.5 * (1 - share)));
  // The light comes from the upper right, so the shading lies along the left.
  for (let line = 1, inner = radius - 3.6; inner > radius * 0.45; line++, inner -= 3.6) {
    drawArc(context, x, y, inner, 0.95, 1.55 - 0.12 * line, (share) => 0.55 * (1 - share));
  }
}

/** Angles are shares of half a circle, clockwise from the right. */
function drawArc(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  from: number,
  to: number,
  inkAt: (share: number) => number,
): void {
  const points = Array.from({ length: 25 }, (_, step) => {
    const angle = Math.PI * mix(from, to, step / 24);
    return { x: x + radius * Math.cos(angle), y: y + radius * Math.sin(angle) };
  });
  drawPenLine(context, points, { nib: NIB, inkAt });
}
