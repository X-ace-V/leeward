import type { Trip } from "../api";
import { FORECAST_HOURS, type PlayClock } from "../playClock";
import { readableHour } from "../race/readableTime";
import { useClock } from "../race/useClock";
import { RISK_LEVELS, RISKS } from "../risk";
import { formatClockTime } from "../wording";

/** Names the colours, and tells the two times apart that the map shows at once. */
export function MapLegend({ trip: { routes, heatmap }, clock }: { trip: Trip; clock: PlayClock }) {
  const departure = routes[0]!.checkpoints[0]!.eta;
  const time = useClock(clock, (state) =>
    formatClockTime(departure, readableHour(state, clock.lastArrivalHour)),
  );
  const hasGlow = useClock(clock, ({ hour }) => hour <= FORECAST_HOURS);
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
        <strong>Road</strong> <span className="spare">weather</span> when you get there
      </p>
      {hasGlow && (
        <p>
          <span className="glow-sample" style={{ background: sample.colour }} />
          <strong>Glow</strong> <span className="spare">weather</span> at {time}
        </p>
      )}
    </section>
  );
}
