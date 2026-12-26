import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createPlayClock, hourAfter, PLAY_SECONDS } from "./playClock";

let isHidden = false;
let isStill = false;

beforeEach(() => {
  vi.useFakeTimers();
  [isHidden, isStill] = [false, false];
  vi.stubGlobal("matchMedia", () => ({ matches: isStill }));
  vi.spyOn(document, "hidden", "get").mockImplementation(() => isHidden);
});

afterEach(() => {
  vi.useRealTimers();
});

const wait = (seconds: number) => vi.advanceTimersByTime(seconds * 1000);

test("the whole drive takes 13 seconds, with a soft start and stop", () => {
  const speedAt = (seconds: number) => hourAfter(seconds + 0.05, 0, 26) - hourAfter(seconds, 0, 26);

  expect(hourAfter(PLAY_SECONDS / 2, 0, 26)).toBeCloseTo(13);
  expect(hourAfter(PLAY_SECONDS - 0.05, 0, 26)).toBeLessThan(26);
  expect(hourAfter(PLAY_SECONDS, 0, 26)).toBe(26);
  expect(speedAt(0)).toBeLessThan(speedAt(5) / 10);
  expect(speedAt(PLAY_SECONDS - 0.05)).toBeLessThan(speedAt(5) / 10);
});

test("the time never runs back or jumps, also from the middle or just before the end", () => {
  for (const start of [0, 13, 25.9]) {
    let before = start;
    for (let seconds = 0; seconds < 14; seconds += 0.01) {
      const hour = hourAfter(seconds, start, 26);
      expect(hour).toBeGreaterThanOrEqual(before);
      expect(hour - before).toBeLessThan(0.03);
      before = hour;
    }
    expect(before).toBe(26);
  }
});

test("it plays to the last arrival, stops, and starts from the beginning when played again", () => {
  const clock = createPlayClock(9, true);
  clock.play();
  wait(5);
  expect(clock.getState().status).toBe("playing");
  wait(9);
  expect(clock.getState()).toMatchObject({ status: "ended", hour: 9 });
  expect(vi.getTimerCount()).toBe(0);

  clock.play();
  expect(clock.getState()).toMatchObject({ status: "playing", hour: 0 });
});

test("it goes on from where it was paused, and the weather stands still in between", () => {
  const clock = createPlayClock(9, true);
  clock.play();
  wait(4);
  clock.pause();
  const paused = clock.getState();
  wait(5);
  expect(clock.getState()).toBe(paused);

  clock.play();
  wait(1);
  expect(clock.getState().hour).toBeGreaterThan(paused.hour);
  expect(clock.getState().hour).toBeLessThan(paused.hour + 1);
});

test("a hand on the time stops the playing at once, and stays between the first and the last hour", () => {
  const clock = createPlayClock(9, true);
  clock.play();
  wait(4);
  clock.setHour(60);
  wait(1);
  expect(clock.getState()).toMatchObject({ status: "paused", hour: 48 });
  clock.setHour(-1);
  expect(clock.getState().hour).toBe(0);
  expect(createPlayClock(52, true).lastHour).toBe(52);
});

test("it plays by itself once, a moment after it may", () => {
  const clock = createPlayClock(9, true);
  clock.autoplay();
  wait(0.6);
  expect(clock.getState().status).toBe("ready");
  wait(14);
  expect(clock.getState().status).toBe("ended");
  clock.autoplay();
  wait(2);
  expect(clock.getState().status).toBe("ended");
});

test("it never plays by itself once the driver has taken over", () => {
  const clock = createPlayClock(9, true);
  clock.autoplay();
  clock.setHour(0);
  wait(2);
  expect(clock.getState()).toMatchObject({ status: "paused", hour: 0 });
});

test("a drive that the driver has started plays on when the map is ready", () => {
  const clock = createPlayClock(10, true);
  clock.play();
  wait(2);
  clock.autoplay();
  const { hour } = clock.getState();
  wait(2);
  expect(clock.getState().hour).toBeGreaterThan(hour);
});

test("it does not play by itself without motion, or when no route is safe", () => {
  const parked = createPlayClock(9, false);
  parked.autoplay();
  isStill = true;
  const still = createPlayClock(9, true);
  still.autoplay();
  wait(2);
  expect(parked.getState().status).toBe("ready");
  expect(still.getState().status).toBe("ready");
});

test("on a hidden page it waits until the page is seen", () => {
  const clock = createPlayClock(9, true);
  isHidden = true;
  clock.autoplay();
  wait(5);
  expect(clock.getState().status).toBe("ready");

  isHidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  wait(1);
  expect(clock.getState().status).toBe("playing");
});

test("without motion it plays hour by hour, and the weather stands still", () => {
  isStill = true;
  const clock = createPlayClock(2.5, true);
  const hours = new Set<number>();
  clock.subscribe(() => hours.add(clock.getState().hour));
  clock.play();
  wait(4);
  expect([...hours]).toEqual([0, 1, 2, 2.5]);
  expect(clock.getState()).toMatchObject({ status: "ended", weatherSeconds: 0 });
});

test("a clock that was halted tells nobody anything more", () => {
  const clock = createPlayClock(9, true);
  const listener = vi.fn();
  clock.autoplay();
  clock.halt();
  const unsubscribe = clock.subscribe(listener);
  wait(3);
  expect(listener).not.toHaveBeenCalled();
  unsubscribe();
  clock.setHour(3);
  expect(listener).not.toHaveBeenCalled();
});
