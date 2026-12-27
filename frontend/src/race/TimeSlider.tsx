import { type CSSProperties, type KeyboardEvent, useLayoutEffect, useRef } from "react";

import type { PlayClock } from "../playClock";
import { readableStep } from "./readableTime";
import type { TimeTrack } from "./timeTrack";
import { useClock } from "./useClock";

/** How many small steps the Page Up and Page Down keys take at once. */
const BIG_STEP = 4;

type TimeSliderProps = {
  clock: PlayClock;
  track: TimeTrack;
  /** The time and what happens then, in words. */
  describe: () => string;
};

/** Its value is the place on the track and not the hour, as the hours after the drive are drawn closer. */
export function TimeSlider({ clock, track, describe }: TimeSliderProps) {
  const input = useRef<HTMLInputElement>(null);
  const valueText = useClock(clock, describe);

  // React would be too slow for every frame.
  useLayoutEffect(() => {
    const follow = () => {
      input.current!.value = String(track.shareOf(clock.getState().hour));
    };
    follow();
    return clock.subscribe(follow);
  }, [clock, track]);

  function handleKeyDown(event: KeyboardEvent) {
    const steps = stepsOf(event.key);
    if (!steps) return;
    event.preventDefault();
    clock.setHour(clock.getState().hour + steps * readableStep(clock.lastArrivalHour));
  }

  const { driveShare, tailStart } = track;
  const shares = { "--drive-share": driveShare, "--tail-start": tailStart ?? 1 } as CSSProperties;
  return (
    <div className="time-slider" style={shares}>
      <input
        ref={input}
        type="range"
        min={0}
        max={1}
        step="any"
        defaultValue={0}
        onChange={(event) => clock.setHour(track.hourAt(event.target.valueAsNumber))}
        onKeyDown={handleKeyDown}
        aria-label="Time on your trip"
        aria-valuetext={valueText}
      />
      {tailStart !== null && <span aria-hidden="true">Forecast to 48 h</span>}
    </div>
  );
}

function stepsOf(key: string): number {
  if (key === "ArrowRight" || key === "ArrowUp") return 1;
  if (key === "ArrowLeft" || key === "ArrowDown") return -1;
  if (key === "PageUp") return BIG_STEP;
  return key === "PageDown" ? -BIG_STEP : 0;
}
