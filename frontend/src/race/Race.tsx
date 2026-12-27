import { useMemo } from "react";

import type { Risk, SpacingMiles, Trip } from "../api";
import { forecastHour, planDrive } from "../map/drive";
import { planGlow } from "../map/glow";
import { FORECAST_HOURS, type PlayClock } from "../playClock";
import { RISK_LEVELS } from "../risk";
import { describeDeparture, formatClockTime, routeName } from "../wording";
import { CheckpointTable } from "./CheckpointTable";
import { Lane } from "./Lane";
import { PlayControl } from "./PlayControl";
import { describeProgress } from "./raceWords";
import { readableHour } from "./readableTime";
import { TimeSlider } from "./TimeSlider";
import { createTimeTrack } from "./timeTrack";

type RaceProps = {
  trip: Trip;
  spacingMiles: SpacingMiles;
  clock: PlayClock;
  selectedIndex: number;
  onSelect: (index: number) => void;
};

/** The routes side by side on one scale of time, so that the fastest is the shortest road. */
export function Race({ trip: { routes, heatmap }, spacingMiles, clock, selectedIndex, onSelect }: RaceProps) {
  const drives = useMemo(() => routes.map(planDrive), [routes]);
  const track = useMemo(() => createTimeTrack(clock.lastArrivalHour, clock.lastHour), [clock]);
  const departure = routes[0]!.checkpoints[0]!.eta;
  const selectedRoute = routes[selectedIndex]!;
  const glow = useMemo(() => planGlow([drives[selectedIndex]!], heatmap), [drives, selectedIndex, heatmap]);

  function describeNow(): string {
    const state = clock.getState();
    const time = formatClockTime(departure, readableHour(state, clock.lastArrivalHour));
    const progress = describeProgress(selectedRoute, routes, drives[selectedIndex]!, clock, state);
    return `${time}. ${routeName(selectedIndex)}: ${progress}${describeGlow(state.hour)}`;
  }

  /** The glow on the map in words, for anyone who cannot see it. */
  function describeGlow(hour: number): string {
    if (hour > FORECAST_HOURS) return "";
    const now = forecastHour(departure, heatmap.start, hour);
    const worst = Math.max(0, ...glow.map(({ risks }) => risks[now] ?? 0)) as Risk;
    return worst > 0 ? `. Worst on the road at this time: ${RISK_LEVELS[worst].name} risk` : "";
  }

  return (
    <section className="race" aria-label="Routes">
      <fieldset>
        <legend className="visually-hidden">Choose a route to see it on the map</legend>
        {routes.map((_, index) => (
          <Lane
            key={index}
            index={index}
            routes={routes}
            drive={drives[index]!}
            departure={departure}
            clock={clock}
            track={track}
            isChosen={index === selectedIndex}
            onChoose={() => onSelect(index)}
          />
        ))}
      </fieldset>
      <TimeSlider clock={clock} track={track} describe={describeNow} />
      <PlayControl clock={clock} departure={departure} isOnlyRoute={routes.length === 1} />
      <CheckpointTable
        checkpoints={selectedRoute.checkpoints}
        routeIndex={selectedIndex}
        spacingMiles={spacingMiles}
      />
      <p className="rest-stops">Driving time only. Add your rest stops. All times are in {describeDeparture(departure)!.zone}.</p>
    </section>
  );
}
