import type { Trip } from "./api";

/** How long the whole drive takes to play, with its soft start and stop. */
export const PLAY_SECONDS = 13;
const RAMP_SECONDS = 0.65;
const CRUISE_SECONDS = PLAY_SECONDS - RAMP_SECONDS;
/** A slow frame delays the truck instead of making it jump. */
const LONGEST_FRAME_SECONDS = 0.05;
const AUTOPLAY_DELAY_MS = 700;
/** Without motion, playing moves on by a whole hour at a time. */
const STILL_SECONDS_PER_HOUR = 0.7;
/** The forecast covers this many hours, so the time can go on after a short drive. */
export const FORECAST_HOURS = 48;
const HOUR_MS = 3_600_000;
/** How much the weather moves while the time is dragged by hand. */
const DRAGGED_WEATHER_SHARE = 0.5;
const LONGEST_DRAGGED_WEATHER_SECONDS = 0.1;

/** "ready" until the drive plays or the driver takes over, and "ended" when all trucks have arrived. */
export type PlayStatus = "ready" | "playing" | "paused" | "ended";

/** Every change makes a new object, so that React can compare them. */
export type PlayState = Readonly<{
  status: PlayStatus;
  /** Hours since the departure. */
  hour: number;
  /** Moves falling rain and snow. It only grows, and stands still while the time does. */
  weatherSeconds: number;
}>;

export type PlayClock = ReturnType<typeof createPlayClock>;

export function createTripClock({ can_travel, routes }: Trip): PlayClock {
  const arrivalHours = routes.map(
    ({ checkpoints }) => (Date.parse(checkpoints.at(-1)!.eta) - Date.parse(checkpoints[0]!.eta)) / HOUR_MS,
  );
  return createPlayClock(Math.max(...arrivalHours), can_travel);
}

/** The time on the trip, shared by everything that moves. It works outside React, as it changes in every frame. */
export function createPlayClock(lastArrivalHour: number, canTravel: boolean) {
  /** The last hour that can be shown. */
  const lastHour = Math.max(FORECAST_HOURS, lastArrivalHour);
  const listeners = new Set<() => void>();
  let state: PlayState = { status: "ready", hour: 0, weatherSeconds: 0 };
  let frame = 0;
  let autoplayTimer = 0;

  function update(changes: Partial<PlayState>) {
    state = { ...state, ...changes };
    for (const listener of listeners) listener();
  }

  /** Ends all that runs or waits to run. The time stays where it is. */
  function halt() {
    cancelAnimationFrame(frame);
    clearTimeout(autoplayTimer);
    document.removeEventListener("visibilitychange", autoplay);
  }

  function play() {
    halt();
    const isStill = prefersStillness();
    const startHour = state.hour >= lastArrivalHour ? 0 : state.hour;
    let playedSeconds = 0;
    let lastTime: number | undefined;

    function advance(time: number) {
      const seconds = Math.min((time - (lastTime ?? time)) / 1000, LONGEST_FRAME_SECONDS);
      lastTime = time;
      playedSeconds += seconds;
      const hour = isStill
        ? Math.min(startHour + Math.floor(playedSeconds / STILL_SECONDS_PER_HOUR), lastArrivalHour)
        : hourAfter(playedSeconds, startHour, lastArrivalHour);
      const hasEnded = hour >= lastArrivalHour;
      if (!hasEnded) frame = requestAnimationFrame(advance);
      if (isStill && hour === state.hour) return;
      const weatherSeconds = state.weatherSeconds + (isStill ? 0 : seconds);
      update({ status: hasEnded ? "ended" : "playing", hour, weatherSeconds });
    }

    frame = requestAnimationFrame(advance);
    update({ status: "playing", hour: startHour });
  }

  function pause() {
    halt();
    if (state.status !== "paused") update({ status: "paused" });
  }

  /** Moves the time by hand, which also stops playing. */
  function setHour(goal: number) {
    halt();
    const hour = Math.min(Math.max(goal, 0), lastHour);
    const draggedSeconds =
      (Math.abs(hour - state.hour) / lastArrivalHour) * PLAY_SECONDS * DRAGGED_WEATHER_SHARE;
    const seconds = prefersStillness() ? 0 : Math.min(draggedSeconds, LONGEST_DRAGGED_WEATHER_SECONDS);
    update({ status: "paused", hour, weatherSeconds: state.weatherSeconds + seconds });
  }

  /** Plays the drive once by itself, soon, unless the driver was faster or would rather not see it. */
  function autoplay() {
    // Before halt, or it would stop a drive that is already playing.
    if (state.status !== "ready" || !canTravel || prefersStillness()) return;
    halt();
    if (document.hidden) document.addEventListener("visibilitychange", autoplay);
    else autoplayTimer = window.setTimeout(() => (document.hidden ? autoplay() : play()), AUTOPLAY_DELAY_MS);
  }

  return {
    lastArrivalHour,
    lastHour,
    /** False when every route is too dangerous. Then the trucks stay parked and only the weather moves. */
    canTravel,
    getState: () => state,
    /** Calls the listener after every change, until the returned function is called. */
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Goes on from the current hour, or from the start once all trucks have arrived. */
    play,
    pause,
    setHour,
    autoplay,
    /** For when the trip is no longer shown. */
    halt,
  };
}

/** Where the time is after playing for some seconds, at an even speed except for a soft start and stop. */
export function hourAfter(seconds: number, startHour: number, endHour: number): number {
  const hoursPerSecond = endHour / CRUISE_SECONDS;
  const cruiseSeconds = (endHour - startHour) / hoursPerSecond;
  const ramp = Math.min(RAMP_SECONDS, cruiseSeconds);
  const secondsLeft = cruiseSeconds + ramp - seconds;
  if (secondsLeft <= 0) return endHour;
  if (seconds < ramp) return startHour + (hoursPerSecond * seconds ** 2) / (2 * ramp);
  if (secondsLeft < ramp) return endHour - (hoursPerSecond * secondsLeft ** 2) / (2 * ramp);
  return startHour + hoursPerSecond * (seconds - ramp / 2);
}

const prefersStillness = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
