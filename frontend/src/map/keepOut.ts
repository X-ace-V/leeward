import type { Box, Pixel } from "./boxes";

const CELL_PX = 6;

/** Marks the parts of the screen that must stay clean, in small squares. */
export function createKeepOut(area: Box) {
  const columns = Math.ceil((area.right - area.left) / CELL_PX);
  const rows = Math.ceil((area.bottom - area.top) / CELL_PX);
  const blocked = new Uint8Array(columns * rows);
  const columnAt = (x: number) => Math.floor((x - area.left) / CELL_PX);
  const rowAt = (y: number) => Math.floor((y - area.top) / CELL_PX);

  function addBox({ left, right, top, bottom }: Box) {
    const firstColumn = Math.max(columnAt(left), 0);
    const lastColumn = Math.min(columnAt(right), columns - 1);
    for (let row = Math.max(rowAt(top), 0); row <= Math.min(rowAt(bottom), rows - 1); row++) {
      for (let column = firstColumn; column <= lastColumn; column++) blocked[row * columns + column] = 1;
    }
  }

  function addLine(line: Pixel[], reach: number) {
    line.forEach((end, index) => {
      const start = line[index - 1] ?? end;
      const box = {
        left: Math.min(start.x, end.x) - reach,
        right: Math.max(start.x, end.x) + reach,
        top: Math.min(start.y, end.y) - reach,
        bottom: Math.max(start.y, end.y) + reach,
      };
      const isInArea = box.right > area.left && box.left < area.right && box.bottom > area.top && box.top < area.bottom;
      if (!isInArea) return;
      const steps = Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / CELL_PX) || 1;
      for (let step = 0; step <= steps; step++) {
        const x = start.x + ((end.x - start.x) * step) / steps;
        const y = start.y + ((end.y - start.y) * step) / steps;
        addBox({ left: x - reach, right: x + reach, top: y - reach, bottom: y + reach });
      }
    });
  }

  return {
    addBox,
    addLine,
    has: ({ x, y }: Pixel) => blocked[rowAt(y) * columns + columnAt(x)] === 1,
  };
}
