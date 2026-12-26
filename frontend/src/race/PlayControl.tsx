import type { PlayClock } from "../playClock";
import { formatClockTime } from "../wording";
import { describeMoment } from "./raceWords";
import { readableHour } from "./readableTime";
import { useClock } from "./useClock";

const ICONS = {
  Play: <path d="M5 2.6v10.8a.7.7 0 0 0 1.07.6l8.4-5.4a.7.7 0 0 0 0-1.2L6.07 2A.7.7 0 0 0 5 2.6Z" />,
  Pause: <path d="M4 2.5h2.7v11H4zM9.3 2.5H12v11H9.3z" />,
  "Play again": (
    <>
      <path className="stroke" d="M3.4 5A5.5 5.5 0 1 1 2.5 8.4" />
      <path d="M2.4 1.6v4.3h4.3z" />
    </>
  ),
};

type PlayControlProps = { clock: PlayClock; departure: string; isOnlyRoute: boolean };

/** The button that plays the trip, and the time it shows. */
export function PlayControl({ clock, departure, isOnlyRoute }: PlayControlProps) {
  const { lastArrivalHour, canTravel } = clock;
  const time = useClock(clock, (state) =>
    formatClockTime(departure, readableHour(state, lastArrivalHour)),
  );
  const moment = useClock(clock, ({ hour }) => describeMoment(clock, hour));
  const hasEveryoneArrived = useClock(clock, ({ hour }) => canTravel && hour === lastArrivalHour);
  const action = useClock(clock, ({ status, hour }) => {
    if (status === "playing") return "Pause";
    return hour >= lastArrivalHour ? "Play again" : "Play";
  });

  return (
    <div className="play-control">
      <button type="button" aria-label={action} onClick={action === "Pause" ? clock.pause : clock.play}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          {ICONS[action]}
        </svg>
      </button>
      <p>
        <strong>{time}</strong> {moment && <span>{moment}</span>}
        {/* Always there, because screen readers only announce changes inside an element they know. */}
        <span role="status">{hasEveryoneArrived && (isOnlyRoute ? "Arrived" : "All arrived")}</span>
      </p>
    </div>
  );
}
