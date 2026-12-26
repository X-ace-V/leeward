import { useSyncExternalStore } from "react";

import type { PlayClock } from "./playClock";
import { formatSliderTime } from "./wording";

type TemporaryTimeControlProps = { clock: PlayClock; departure: string };

/** TEMPORARY: keeps the map usable until the lanes with their own slider take its place. */
export function TemporaryTimeControl({ clock, departure }: TemporaryTimeControlProps) {
  const { hour, status } = useSyncExternalStore(clock.subscribe, clock.getState);
  const isPlaying = status === "playing";
  return (
    <p>
      <button type="button" onClick={isPlaying ? clock.pause : clock.play}>
        {isPlaying ? "Pause" : "Play"}
      </button>{" "}
      <input
        type="range"
        min={0}
        max={clock.lastHour}
        step="any"
        value={hour}
        onChange={(event) => clock.setHour(event.target.valueAsNumber)}
        aria-label="Time on your trip"
        aria-valuetext={formatSliderTime(departure, hour)}
      />{" "}
      {formatSliderTime(departure, hour)}
    </p>
  );
}
