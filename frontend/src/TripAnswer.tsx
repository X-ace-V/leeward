import { useEffect, useRef } from "react";

import type { Trip } from "./api";
import {
  describeWorstWeather,
  explainChoice,
  formatDuration,
  formatMiles,
  formatTime,
  routeName,
} from "./wording";

export function TripAnswer({ trip }: { trip: Trip }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [best] = trip.routes;

  // The form is as tall as the screen, so the answer would otherwise appear out of sight.
  useEffect(() => {
    heading.current?.scrollIntoView();
    heading.current?.focus({ preventScroll: true });
  }, [trip]);

  if (!best) return null;
  if (!trip.can_travel) {
    return (
      <div className="answer">
        <h2 ref={heading} tabIndex={-1}>
          Do not drive this trip.
        </h2>
        <p>
          {trip.routes.length === 1 ? "The only route" : "Every route"} goes through weather that is
          too dangerous for your truck and load. Try leaving at another time.
        </p>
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
        <dd>{explainChoice(trip.routes)}</dd>
      </dl>
    </div>
  );
}
