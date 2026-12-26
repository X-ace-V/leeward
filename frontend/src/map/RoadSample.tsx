import type { CSSProperties } from "react";

import type { Risk } from "../api";
import { RISK_LEVELS } from "../risk";

/** A short piece of road, drawn as on the map. */
export function RoadSample({ risk, style }: { risk: Risk; style?: CSSProperties }) {
  const { colour, widthPx } = RISK_LEVELS[risk];
  return (
    <span
      className={risk === 4 ? "road-sample no-travel" : "road-sample"}
      style={{ background: colour, height: widthPx, ...style }}
    />
  );
}
