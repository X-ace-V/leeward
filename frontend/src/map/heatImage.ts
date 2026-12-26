import { RISK_LEVELS, RISKS } from "../risk";
import { type HeatGrid, interpolateRisks } from "./heatGrid";

type Rgb = [red: number, green: number, blue: number];

const RISK_RGB = RISKS.map((risk): Rgb => {
  const colour = parseInt(RISK_LEVELS[risk].colour.slice(1), 16);
  return [colour >> 16, (colour >> 8) & 255, colour & 255];
});

/** The heat for one hour, as red, green, blue and alpha for each cell. */
export function heatPixels(grid: HeatGrid, pointRisks: number[]): Uint8ClampedArray<ArrayBuffer> {
  const risks = interpolateRisks(grid, pointRisks);
  const pixels = new Uint8ClampedArray(risks.length * 4);
  for (let cell = 0; cell < risks.length; cell++) {
    const strength = grid.strengths[cell]!;
    if (strength === 0) continue;
    const lower = Math.min(Math.floor(risks[cell]!), RISK_RGB.length - 2);
    const from = RISK_RGB[lower]!;
    const to = RISK_RGB[lower + 1]!;
    const share = risks[cell]! - lower;
    const offset = cell * 4;
    pixels[offset] = from[0] + (to[0] - from[0]) * share;
    pixels[offset + 1] = from[1] + (to[1] - from[1]) * share;
    pixels[offset + 2] = from[2] + (to[2] - from[2]) * share;
    pixels[offset + 3] = strength * 255;
  }
  return pixels;
}
