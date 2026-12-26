import type { KeyboardEvent } from "react";

import { type Drive, hourAtMile } from "./drive";
import { RoadSample } from "./RoadSample";

export const LAST_HOUR = 48;
const ARROW_STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
};

type TimeSliderProps = {
  drive: Drive;
  hour: number;
  spokenValue: string;
  onChange: (hour: number) => void;
};

/** Its track is the road unrolled, by the hour in which the truck drives it. */
export function TimeSlider({ drive, hour, spokenValue, onChange }: TimeSliderProps) {
  const { arrivalHour } = drive;

  /** A step of 15 minutes suits a finger, but takes too many presses of a key. */
  function handleKeyDown(event: KeyboardEvent) {
    const step = ARROW_STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    onChange(Math.min(Math.max(hour + step, 0), LAST_HOUR));
  }

  return (
    <div className="time-slider">
      <div className="slider-track">
        <Ribbon drive={drive} />
        <input
          type="range"
          min={0}
          max={LAST_HOUR}
          step={0.25}
          value={hour}
          onChange={(event) => onChange(event.target.valueAsNumber)}
          onKeyDown={handleKeyDown}
          aria-label="Time on your trip"
          aria-valuetext={spokenValue}
        />
      </div>
      <SliderLabels arrivalHour={arrivalHour} />
    </div>
  );
}

function Ribbon({ drive }: { drive: Drive }) {
  return (
    <div className="slider-ribbon">
      {drive.stretches.map(({ risk, fromMile, toMile }) => {
        const from = hourAtMile(drive, fromMile);
        const to = Math.min(hourAtMile(drive, toMile), LAST_HOUR);
        if (from >= LAST_HOUR) return null;
        // Half a pixel more, or the line behind shows between two pieces.
        const style = { left: percent(from), width: `calc(${percent(to - from)} + 0.5px)` };
        return <RoadSample key={fromMile} risk={risk} style={style} />;
      })}
    </div>
  );
}

/** "Arrive" starts below the end of the road, or as near to it as the other words allow. */
function SliderLabels({ arrivalHour }: { arrivalHour: number }) {
  if (arrivalHour > LAST_HOUR) {
    return (
      <div className="slider-labels" aria-hidden="true">
        <span>Leave</span>
        <span className="last-hour">48 hours</span>
      </div>
    );
  }
  const column = (hours: number) => `minmax(max-content, ${Math.max(hours, 0.01)}fr)`;
  const columns = { gridTemplateColumns: `${column(arrivalHour)} ${column(LAST_HOUR - arrivalHour)}` };
  return (
    <div className="slider-labels" style={columns} aria-hidden="true">
      <span>Leave</span>
      <span className="after-drive">
        <span>Arrive</span>
        <span>48 hours</span>
      </span>
    </div>
  );
}

const percent = (hours: number) => `${(hours / LAST_HOUR) * 100}%`;
