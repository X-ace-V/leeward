import type { Risk } from "./api";

/**
 * Every risk level, indexed by Risk: the colour and width of a road with that risk. Each level is
 * darker and wider than the one before, so that they stay apart without seeing colour. Low is the
 * exception: it is plain ink, as there is nothing to say.
 */
export const RISK_LEVELS: Record<Risk, { name: string; colour: string; widthPx: number }> = {
  0: { name: "Low", colour: "#1d1c1a", widthPx: 4 },
  1: { name: "Moderate", colour: "#e2ab55", widthPx: 6 },
  2: { name: "High", colour: "#cf6f42", widthPx: 8 },
  3: { name: "Severe", colour: "#a13030", widthPx: 10 },
  4: { name: "No Travel", colour: "#4d1a2e", widthPx: 11 },
};

export const RISKS: Risk[] = [0, 1, 2, 3, 4];
