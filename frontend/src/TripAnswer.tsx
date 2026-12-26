import { useEffect, useRef } from "react";

import type { Trip } from "./api";
import { routeName } from "./wording";

export function TripAnswer({ trip }: { trip: Trip }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), [trip]);

  return (
    <div className="answer">
      <h2 ref={heading} tabIndex={-1}>
        {trip.can_travel ? `Take ${routeName(0)}.` : "Do not drive this trip."}
      </h2>
      <p>{trip.reason}</p>
    </div>
  );
}
