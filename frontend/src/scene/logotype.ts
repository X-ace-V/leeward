/** The name on the trailer, drawn for this truck. Every letter is 100 high, with y upwards from its foot. */

type Corner = [x: number, y: number];

interface Letter {
  /** How far the next letter moves along, which includes the space that suits this pair. */
  advance: number;
  /** The outline, and the hole if there is one. */
  shapes: Corner[][];
}

const E_SHAPE: Corner[] = [[0, 0], [0, 100], [88, 100], [80, 80], [26, 80], [26, 60], [77, 60], [69, 41], [26, 41], [26, 20], [88, 20], [80, 0]];

const LETTERS: Letter[] = [
  { advance: 95, shapes: [[[0, 0], [0, 100], [26, 100], [26, 20], [86, 20], [78, 0]]] },
  { advance: 101, shapes: [E_SHAPE] },
  { advance: 98, shapes: [E_SHAPE] },
  {
    advance: 135,
    shapes: [[[0, 100], [26, 100], [38, 36], [59, 84], [83, 84], [104, 36], [116, 100], [142, 100], [121, 0], [91, 0], [71, 48], [51, 0], [21, 0]]],
  },
  {
    advance: 126,
    shapes: [
      [[0, 0], [58, 100], [111, 100], [111, 0], [85, 0], [85, 21], [42, 21], [30, 0]],
      [[53, 40], [85, 40], [85, 80], [76, 80]],
    ],
  },
  {
    advance: 116,
    shapes: [
      [[0, 0], [0, 100], [86, 100], [102, 84], [102, 52], [86, 37], [83, 37], [107, 0], [76, 0], [52, 37], [26, 37], [26, 0]],
      [[26, 80], [69, 80], [76, 73], [76, 63], [69, 56], [26, 56]],
    ],
  },
  {
    advance: 104,
    shapes: [
      [[0, 0], [0, 100], [84, 100], [104, 80], [104, 20], [84, 0]],
      [[26, 20], [26, 80], [70, 80], [78, 72], [78, 28], [70, 20]],
    ],
  },
];

/** How far the letters lean forward for each unit of height. */
const LEAN = 0.27;
const WORD_WIDTH = LETTERS.reduce((sum, { advance }) => sum + advance, 0) + 80 * LEAN;
/** The line of speed under the word: thick below the last letter, and thinning out behind the first. */
const STREAK: Corner[] = [[-34, -19], [WORD_WIDTH - 42, -12], [WORD_WIDTH - 42, -23]];

/** The clean paper that the word stands on, leaning as it does. */
const PANEL: Corner[] = [[-44, -36], [-44, 118], [WORD_WIDTH - 2, 118], [WORD_WIDTH - 2, -36]];

export interface Logotype {
  panel: string;
  /** The letters and the line of speed, to be filled by the even-odd rule. */
  word: string;
  /** Every side of the letters as a stroke of its own, which keeps the corners sharp. */
  edges: string;
}

/** SVG paths for the word, with the foot of its first letter at (left, foot) and y upwards. */
export function logotypeAt(left: number, foot: number, width: number): Logotype {
  const scale = width / WORD_WIDTH;
  const place = (corners: Corner[], start: number) =>
    corners.map(([x, y]) => `${left + (start + x + y * LEAN) * scale} ${foot + y * scale}`);
  let start = 0;
  const outlines = LETTERS.flatMap(({ advance, shapes }) => {
    const placed = shapes.map((shape) => place(shape, start));
    start += advance;
    return placed;
  });
  const closed = (corners: string[]) => `M${corners.join(" L")} Z`;
  return {
    panel: closed(place(PANEL, 0)),
    word: [...outlines, place(STREAK, 0)].map(closed).join(" "),
    edges: outlines.flatMap((corners) => corners.map((corner, index) => `M${corners.at(index - 1)} L${corner}`)).join(" "),
  };
}
