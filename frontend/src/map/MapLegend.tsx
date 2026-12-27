import type { Trip } from "../api";
import { RISK_LEVELS, RISKS } from "../risk";
import { OTHER_ROUTE, OTHER_ROUTE_PX } from "./roadLayers";

/** Names the colours, and tells the two times apart that the map shows at once. */
export function MapLegend({ trip: { routes, heatmap } }: { trip: Trip }) {
  const hasNoTravel =
    routes.some(({ worst_risk }) => worst_risk === 4) || heatmap.points.some(({ risks }) => risks.includes(4));
  const sample = RISK_LEVELS[1];

  return (
    <section className="map-legend" aria-label="Colors on the map">
      <h2>Weather risk</h2>
      <ul>
        {RISKS.filter((risk) => risk < 4 || hasNoTravel).map((risk) => (
          <li key={risk}>
            <span
              className={risk === 4 ? "road-sample no-travel" : "road-sample"}
              style={{ background: RISK_LEVELS[risk].colour, height: RISK_LEVELS[risk].widthPx }}
            />
            {RISK_LEVELS[risk].name}
          </li>
        ))}
      </ul>
      <p>
        <span className="road-sample" style={{ background: sample.colour, height: sample.widthPx }} />
        <strong>Road</strong> when you get there
      </p>
      <p>
        <span className="glow-sample" style={{ background: sample.colour }} />
        <strong>Glow</strong> <span className="spare">right </span>now<span className="spare"> on the slider</span>
      </p>
      <p>
        <span className="checkpoint-sample" />
        <strong>Weather check</strong>, tap<span className="spare"> for details</span>
      </p>
      {routes.length > 1 && (
        <p>
          <span className="road-sample" style={{ background: OTHER_ROUTE, height: OTHER_ROUTE_PX }} />
          Other routes, tap<span className="spare"> to choose</span>
        </p>
      )}
    </section>
  );
}
