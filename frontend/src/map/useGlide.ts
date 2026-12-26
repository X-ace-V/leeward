import { useEffect, useState } from "react";

const SHARE_PER_FRAME = 0.25;
const CLOSE_ENOUGH = 0.01;

/** Follows a number smoothly, and ends on exactly that number. */
export function useGlide(goal: number): number {
  const [value, setValue] = useState(goal);

  useEffect(() => {
    if (value === goal) return;
    const frame = requestAnimationFrame(() => setValue(stepTowards(goal, value)));
    return () => cancelAnimationFrame(frame);
  }, [value, goal]);

  return value;
}

function stepTowards(goal: number, value: number): number {
  const isClose = Math.abs(goal - value) < CLOSE_ENOUGH;
  if (isClose || matchMedia("(prefers-reduced-motion: reduce)").matches) return goal;
  return value + (goal - value) * SHARE_PER_FRAME;
}
