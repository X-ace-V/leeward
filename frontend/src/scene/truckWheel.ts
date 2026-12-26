import { PAPER, createLayer, onPixel } from "./canvas";
import { mix } from "./noise";
import { drawRing } from "./pen";

interface Wheel {
  /** Turns the wheel to where it is after rolling this far, in CSS pixels. */
  roll(distance: number): void;
  /** (x, y) is the middle of the wheel. */
  draw(context: CanvasRenderingContext2D, x: number, y: number): void;
}

/** Radii as shares of the tyre's. */
const RIM = 0.6;
const HOLES = 0.4;
const NUTS = 0.235;
const HUB = 0.12;
const HOLE_COUNT = 10;
/** The light comes from the upper right; y grows downwards here. */
const LIGHT = -Math.PI / 4;

/** 1 on the side towards the light, 0 on the far side. */
const facing = (angle: number) => 0.5 + 0.5 * Math.cos(angle - LIGHT);
const fullInk = () => 1;

/** The light stays where it is: only the tread, the hand holes and the nuts are on the turning layer. */
export function createWheel(radius: number, nib: number, simple: boolean): Wheel {
  const size = Math.ceil(radius * 2.2);
  const onLayer = (paint: (context: CanvasRenderingContext2D) => void) => {
    const context = createLayer(size, size);
    context.translate(size / 2, size / 2);
    paint(context);
    return context.canvas;
  };
  const lettersOn = (ring: number, width: number) => Math.round((2 * Math.PI * ring) / width);

  const still = onLayer((context) => {
    // A thin gap sets the tyre apart from the dark space above it, but not from its shadow.
    context.translate(0, -radius * 0.07);
    disc(context, radius * 1.02, PAPER);
    context.translate(0, radius * 0.07);
    const rim = radius * (RIM - 0.045);
    drawRing(context, "-", { radius: rim, count: lettersOn(rim, nib * 0.62), nib: nib * 0.8, inkAt: (angle) => 0.85 - 0.5 * facing(angle) });
    const dish = radius * 0.5;
    if (!simple) drawRing(context, ".", { radius: dish, count: lettersOn(dish, nib * 0.6), nib: nib * 0.8, inkAt: (angle) => 0.75 - 0.6 * facing(angle) });
    const hub = radius * HUB;
    drawRing(context, "-", { radius: hub, count: 10, nib: nib * 0.6, inkAt: (angle) => 1 - 0.5 * facing(angle) });
  });

  const turning = onLayer((context) => {
    const wall = radius * (1 - RIM - 0.03);
    const rings = Math.max(2, Math.round(wall / (nib * 1.15)));
    const pitch = wall / rings;
    drawRing(context, "-", { radius: radius * 0.985, count: lettersOn(radius, nib * 0.62), nib: nib * 0.8, inkAt: fullInk });
    for (let ring = 0; ring < rings; ring++) {
      // The letters are taller than their ring, so the outer and inner ones move in to keep the tyre round.
      const middle = radius - pitch * mix(0.72, rings - 0.72, ring / (rings - 1));
      const count = Math.round(lettersOn(middle, pitch * 0.8) / 4) * 4;
      drawRing(context, ring === 0 ? "@@@#" : "@", { radius: middle, count, nib: pitch * 0.96, inkAt: fullInk });
    }
    drawRing(context, simple ? "o" : "@", { radius: radius * HOLES, count: HOLE_COUNT, nib: radius * 0.15, inkAt: fullInk });
    if (!simple) drawRing(context, ".", { radius: radius * NUTS, count: HOLE_COUNT, nib: radius * 0.13, inkAt: () => 0.8 });
  });

  const light = onLayer((context) => {
    const sheen = context.createLinearGradient(radius * 0.7, -radius * 0.7, -radius * 0.2, radius * 0.2);
    sheen.addColorStop(0, `${PAPER}48`);
    sheen.addColorStop(1, `${PAPER}00`);
    disc(context, radius * 1.05, sheen);
  });

  // All wheels turn alike, so the layers are put together once for each frame.
  const wheel = createLayer(size, size);
  wheel.translate(size / 2, size / 2);
  const add = (layer: HTMLCanvasElement) => wheel.drawImage(layer, -size / 2, -size / 2, size, size);
  return {
    roll(distance) {
      wheel.clearRect(-size / 2, -size / 2, size, size);
      add(still);
      wheel.save();
      wheel.rotate(distance / radius);
      add(turning);
      wheel.restore();
      add(light);
    },
    draw(context, x, y) {
      context.drawImage(wheel.canvas, onPixel(x - size / 2), onPixel(y - size / 2), size, size);
    },
  };
}

function disc(context: CanvasRenderingContext2D, radius: number, paint: string | CanvasGradient): void {
  context.beginPath();
  context.arc(0, 0, radius, 0, 2 * Math.PI);
  context.fillStyle = paint;
  context.fill();
}
