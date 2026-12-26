const SCALE = 2;

/**
 * A disc for the map's symbols, with an edge of one pixel. A middle of one pixel makes it a pill
 * that the map can stretch sideways.
 */
export function roundImage(diameter: number, fill: string, edge = fill, middle = 0) {
  const [width, height] = [(diameter + middle) * SCALE, diameter * SCALE];
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const across = Math.max(0, Math.abs(x + 0.5 - width / 2) - (middle * SCALE) / 2);
      const inward = height / 2 - Math.hypot(across, y + 0.5 - height / 2);
      const colour = parseInt((inward < SCALE ? edge : fill).slice(1), 16);
      const opacity = 255 * Math.min(Math.max(inward, 0), 1);
      data.set([colour >> 16, (colour >> 8) & 255, colour & 255, opacity], (y * width + x) * 4);
    }
  }
  return { image: { width, height, data }, pixelRatio: SCALE };
}
