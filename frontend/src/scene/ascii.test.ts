import { expect, test } from "vitest";
import { gridFor } from "./ascii";

test("a grid covers the whole area, also when the cells do not fit evenly", () => {
  const { columns, rows, cellWidth, cellHeight } = gridFor(101, 53, 8.4);
  expect(columns * cellWidth).toBeGreaterThanOrEqual(101);
  expect(rows * cellHeight).toBeGreaterThanOrEqual(53);
});

test("cells are whole screen pixels and never too small to read", () => {
  expect(gridFor(100, 100, 8.4)).toMatchObject({ cellWidth: 8, cellHeight: 12 });
  expect(gridFor(100, 100, 3).cellWidth).toBe(6);
});
