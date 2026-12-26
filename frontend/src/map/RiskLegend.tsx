import { RISK_LEVELS, RISKS } from "../risk";

export function RiskLegend() {
  return (
    <div className="risk-legend">
      <p>Weather risk</p>
      <ul>
        {RISKS.map((risk) => (
          <li key={risk}>
            <span className="risk-dot" style={{ background: RISK_LEVELS[risk].colour }} />
            {RISK_LEVELS[risk].name}
          </li>
        ))}
      </ul>
    </div>
  );
}
