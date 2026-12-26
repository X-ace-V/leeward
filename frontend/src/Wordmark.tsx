import { logotypeAt } from "./scene/logotype";

const WIDTH = 160;
/** From the foot of the letters to their top, at that width. */
const HEIGHT = 20;
const { word } = logotypeAt(0, 0, WIDTH);

/**
 * The name in the lettering of the trailer. Its box starts at the L and ends at the foot of the letters;
 * the line of speed runs out of it, to the left and below.
 */
export function Wordmark() {
  return (
    <svg
      className="wordmark"
      viewBox={`0 ${-HEIGHT} ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Leeward"
    >
      {/* The logotype is drawn with y upwards. */}
      <path d={word} transform="scale(1 -1)" fillRule="evenodd" />
    </svg>
  );
}
