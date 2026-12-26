import { RISK_LEVELS, RISKS } from "../risk";

export function RiskLegend() {
  return (
    <ul className="risk-legend" aria-label="Weather risk">
      {RISKS.map((risk) => (
        <li key={risk}>
          <span className="risk-dot" style={{ background: RISK_LEVELS[risk].colour }} />
          {RISK_LEVELS[risk].name}
        </li>
      ))}
    </ul>
  );
}
