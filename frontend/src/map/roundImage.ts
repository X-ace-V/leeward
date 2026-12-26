const SCALE = 2;

/** A disc with an edge, for the map's symbols. */
export function roundImage(diameter: number, fill: string, edge: string, edgePx: number) {
  const size = diameter * SCALE;
  const data = new Uint8Array(size * size * 4);
  const [inner, outer] = [channelsOf(fill), channelsOf(edge)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inward = size / 2 - Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
      // Half a pixel of blending on either side keeps both borders smooth.
      const share = clamp(inward - edgePx * SCALE + 0.5);
      const colour = outer.map((channel, index) => channel + (inner[index]! - channel) * share);
      data.set([...colour, 255 * clamp(inward + 0.5)], (y * size + x) * 4);
    }
  }
  return { image: { width: size, height: size, data }, pixelRatio: SCALE };
}

const channelsOf = (colour: string) =>
  [1, 3, 5].map((start) => parseInt(colour.slice(start, start + 2), 16));

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
