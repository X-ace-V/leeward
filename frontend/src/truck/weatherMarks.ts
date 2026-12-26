/** The three signs of weather, drawn alike around the trucks, on the land and above the lanes. */

export const INK = "#1d1c1a";
export const PAPER = "#ffffff";

type MarkStyle = {
  ink: string;
  opacity: number;
  /** The width of a white edge, which keeps the mark clear of what lies below it. */
  edge?: number;
};

const ARMS = [0, 1, 2].map((arm) => [Math.cos((arm * Math.PI) / 3), Math.sin((arm * Math.PI) / 3)] as const);

/** A star with six arms around (x, y). */
export function paintFlake(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  turn: number,
  style: MarkStyle,
) {
  const [cos, sin] = [Math.cos(turn) * radius, Math.sin(turn) * radius];
  context.beginPath();
  for (const [armX, armY] of ARMS) {
    const reachX = armX * cos - armY * sin;
    const reachY = armX * sin + armY * cos;
    context.moveTo(x - reachX, y - reachY);
    context.lineTo(x + reachX, y + reachY);
  }
  strokeMark(context, radius * 0.385, style);
}

/** A drop of rain that falls towards the lower left, with its upper end at (x, y). */
export function paintDash(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  lineWidth: number,
  style: MarkStyle,
) {
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x - length * 0.27, y + length);
  strokeMark(context, lineWidth, style);
}

/** A gust that comes from the right and rolls up around (x, y). */
export function paintCurl(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  lineWidth: number,
  style: MarkStyle,
) {
  const at = (across: number, down: number) => [x + across * radius, y + down * radius] as const;
  context.beginPath();
  context.moveTo(...at(1.9, 0.1));
  context.bezierCurveTo(...at(1, -0.35), ...at(0.4, 0.3), ...at(-0.3, 0));
  context.bezierCurveTo(...at(-1.05, -0.3), ...at(-0.85, -1.05), ...at(-0.3, -0.85));
  context.bezierCurveTo(...at(0.1, -0.7), ...at(-0.1, -0.25), ...at(-0.42, -0.42));
  strokeMark(context, lineWidth, style);
}

/** Strokes the current path. */
export function strokeMark(
  context: CanvasRenderingContext2D,
  lineWidth: number,
  { ink, opacity, edge = 0 }: MarkStyle,
) {
  const opacityBefore = context.globalAlpha;
  context.globalAlpha = opacityBefore * opacity;
  if (edge) {
    context.strokeStyle = PAPER;
    context.lineWidth = lineWidth + edge;
    context.stroke();
  }
  context.strokeStyle = ink;
  context.lineWidth = lineWidth;
  context.stroke();
  context.globalAlpha = opacityBefore;
}

/** From 0 to 1 and back to 0 during the life of a mark, so that none appears or ends suddenly. */
export const fadeInAndOut = (life: number) => Math.sqrt(Math.sin(Math.PI * life));
