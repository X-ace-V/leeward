import { beforeEach, expect, test, vi } from "vitest";

import { composeScene } from "./composeScene";
import { mountScene } from "./mountScene";

vi.mock("./composeScene");

const draw = vi.fn();
let container: HTMLElement;
let width: number;
let reportSize: () => void;
let reportVisible: (isIntersecting: boolean) => void;

/** Lets the browser draw this many frames, a 50th of a second apart. */
const drive = (frames: number) => vi.advanceTimersByTime(frames * 20);
const drawn = () => draw.mock.lastCall as [time: number, distance: number];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (tick: FrameRequestCallback) => window.setTimeout(() => tick(performance.now()), 20));
  vi.stubGlobal("cancelAnimationFrame", window.clearTimeout);
  vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal("ResizeObserver", class {
    constructor(report: () => void) { reportSize = report; }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(report: (entries: { isIntersecting: boolean }[]) => void) {
      reportVisible = (isIntersecting) => report([{ isIntersecting }]);
    }
    observe() {}
    disconnect() {}
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ setTransform() {} } as never);
  vi.mocked(composeScene).mockReset().mockReturnValue(draw);
  width = 1000;
  container = document.createElement("div");
  Object.defineProperty(container, "clientWidth", { get: () => width });
  return () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  };
});

function mountAndDrive() {
  const unmount = mountScene(container);
  reportSize();
  reportVisible(true);
  drive(10);
  return unmount;
}

test("drives on from the same place after a resize, which it prepares for only once", () => {
  mountAndDrive();
  const [time, distance] = drawn();

  for (width = 1010; width <= 1050; width += 10) {
    reportSize();
    drive(1);
  }
  width = 1050;
  drive(10);

  expect(composeScene).toHaveBeenCalledTimes(2);
  expect(drawn()[0] - time).toBeCloseTo(0.3, 1);
  expect(drawn()[1] - distance).toBeCloseTo((drawn()[0] - time) * 64);
});

test("does nothing when the width is still the same, as when a phone hides its address bar", () => {
  mountAndDrive();
  reportSize();
  drive(20);
  expect(composeScene).toHaveBeenCalledOnce();
});

test("stands still off screen and goes on from there", () => {
  mountAndDrive();
  const [time] = drawn();
  reportVisible(false);
  drive(100);
  expect(drawn()[0]).toBe(time);

  reportVisible(true);
  drive(3);
  expect(drawn()[0] - time).toBeCloseTo(0.04);
});

test("leaves nothing behind", () => {
  mountAndDrive()();
  draw.mockClear();
  drive(10);
  expect(draw).not.toHaveBeenCalled();
  expect(container).toBeEmptyDOMElement();
});
