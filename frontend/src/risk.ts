import type { Risk } from "./api";

/** Every risk level, indexed by Risk. One hue that deepens, so a darker dot is always worse. */
export const RISK_LEVELS: Record<Risk, { name: string; colour: string }> = {
  0: { name: "Low", colour: "#f1dfd3" },
  1: { name: "Moderate", colour: "#e6b8a5" },
  2: { name: "High", colour: "#d17a62" },
  3: { name: "Severe", colour: "#a83a28" },
  4: { name: "No Travel", colour: "#54120b" },
};

export const RISKS: Risk[] = [0, 1, 2, 3, 4];
