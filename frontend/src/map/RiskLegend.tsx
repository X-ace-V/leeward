import type { Risk } from "../api";
import { RISK_LEVELS } from "../risk";
import { RoadSample } from "./RoadSample";

export function RiskLegend({ risks }: { risks: Risk[] }) {
  return (
    <ul className="risk-legend" aria-label="Weather risk">
      {risks.map((risk) => (
        <li key={risk}>
          <RoadSample risk={risk} />
          {RISK_LEVELS[risk].name}
        </li>
      ))}
    </ul>
  );
}
