import { useLayoutEffect, useRef } from "react";

import type { Route } from "../api";
import type { Drive } from "../map/drive";
import type { PlayClock } from "../playClock";
import {
  describeArrival,
  describeBadges,
  describeRouteRisk,
  formatDuration,
  routeName,
} from "../wording";
import { createLanePainter } from "./lanePainter";
import { describeProgress } from "./raceWords";
import type { TimeTrack } from "./timeTrack";
import { useClock } from "./useClock";

type LaneProps = {
  index: number;
  routes: Route[];
  drive: Drive;
  departure: string;
  clock: PlayClock;
  track: TimeTrack;
  isChosen: boolean;
  onChoose: () => void;
};

/** One route as a straight road with its truck. The slider below uses the same scale of time. */
export function Lane(props: LaneProps) {
  const { index, routes, drive, departure, clock, track, isChosen, onChoose } = props;
  const route = routes[index]!;
  const hasArrived = useClock(clock, ({ hour }) => clock.canTravel && hour >= drive.arrivalHour);
  const progress = useClock(clock, (state) => describeProgress(route, routes, drive, clock, state));
  const canvas = useLanePainting(drive, clock, track, isChosen);
  const badges = describeBadges(route.badges);
  const duration = formatDuration(route.duration_seconds);
  const arrival = clock.canTravel && describeArrival(departure, route.arrival, false);

  // What the trucks do changes all the time, so the name says what stays true.
  const name = [routeName(index), badges, arrival, duration, describeRouteRisk(route)];
  return (
    <label className={isChosen ? "lane is-chosen" : "lane"}>
      <input
        type="radio"
        name="route"
        className="visually-hidden"
        checked={isChosen}
        onChange={onChoose}
        aria-label={name.filter(Boolean).join(", ")}
      />
      <span className="lane-top">
        <strong>{routeName(index)}</strong>
        {badges && <span>{badges}</span>}
        {arrival && (
          <span className={hasArrived ? "arrival is-past" : "arrival"}>
            {describeArrival(departure, route.arrival, hasArrived)}
          </span>
        )}
      </span>
      <canvas ref={canvas} aria-hidden="true" />
      <span className="lane-bottom">
        <span className="progress">{progress}</span>
        <span>{duration}</span>
      </span>
    </label>
  );
}

/** Paints straight from the clock, as React would be too slow for every frame. */
function useLanePainting(drive: Drive, clock: PlayClock, track: TimeTrack, isChosen: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latestIsChosen = useRef(isChosen);
  const repaint = useRef<() => void>(null);

  // Before the page is shown, or it would glide in with empty lanes.
  useLayoutEffect(() => {
    const painter = createLanePainter(canvas.current!, drive, track);
    if (!painter) return;
    const paint = () =>
      painter.paint({
        ...clock.getState(),
        ...(!clock.canTravel && { hour: 0 }),
        isChosen: latestIsChosen.current,
      });
    const fitAndPaint = () => {
      painter.fit();
      paint();
    };
    fitAndPaint();
    repaint.current = paint;
    const resizes = new ResizeObserver(fitAndPaint);
    resizes.observe(canvas.current!);
    const unsubscribe = clock.subscribe(paint);
    return () => {
      unsubscribe();
      resizes.disconnect();
      repaint.current = null;
    };
  }, [drive, clock, track]);

  useLayoutEffect(() => {
    latestIsChosen.current = isChosen;
    repaint.current?.();
  }, [isChosen]);

  return canvas;
}
