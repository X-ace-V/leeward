import { useEffect, useRef } from "react";

import type { Trip } from "./api";
import { describeWorstWeather, formatDuration, formatMiles, formatTime, routeName } from "./wording";

export function TripAnswer({ trip }: { trip: Trip }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [best] = trip.routes;

  useEffect(() => heading.current?.focus(), [trip]);

  if (!best) return null;
  if (!trip.can_travel) {
    return (
      <div className="answer">
        <h2 ref={heading} tabIndex={-1}>
          Do not drive this trip.
        </h2>
        <p>{trip.reason}</p>
        <dl>
          <dt>{routeName(0)}</dt>
          <dd>{describeWorstWeather(best)}</dd>
        </dl>
      </div>
    );
  }
  return (
    <div className="answer">
      <h2 ref={heading} tabIndex={-1}>
        Take {routeName(0)}.
      </h2>
      <dl>
        <dt>Arrive</dt>
        <dd>{formatTime(best.arrival)}</dd>
        <dt>Drive</dt>
        <dd>
          {formatDuration(best.duration_seconds)}, {formatMiles(best.distance_miles)}
        </dd>
        <dt>Worst weather</dt>
        <dd>{describeWorstWeather(best)}</dd>
        <dt>Why this one</dt>
        <dd>{trip.reason}</dd>
      </dl>
    </div>
  );
}
