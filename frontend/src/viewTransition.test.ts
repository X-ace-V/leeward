import { afterEach, expect, test, vi } from "vitest";

import { withViewTransition } from "./viewTransition";

const startViewTransition = vi.fn((change: () => void) => {
  change();
  return { ready: Promise.reject(new Error("In the background")), finished: Promise.resolve() };
});

function stubBrowser({ prefersReducedMotion }: { prefersReducedMotion: boolean }) {
  Object.assign(document, { startViewTransition });
  vi.stubGlobal("matchMedia", () => ({ matches: prefersReducedMotion }));
}

afterEach(() => {
  Reflect.deleteProperty(document, "startViewTransition");
  vi.unstubAllGlobals();
  startViewTransition.mockClear();
});

test("animates the change where the browser can", () => {
  stubBrowser({ prefersReducedMotion: false });
  const change = vi.fn();
  withViewTransition(change);
  expect(startViewTransition).toHaveBeenCalledOnce();
  expect(change).toHaveBeenCalledOnce();
});

test("changes at once when the driver prefers less motion", () => {
  stubBrowser({ prefersReducedMotion: true });
  const change = vi.fn();
  withViewTransition(change);
  expect(startViewTransition).not.toHaveBeenCalled();
  expect(change).toHaveBeenCalledOnce();
});

test("changes at once where the browser has no view transitions", () => {
  const change = vi.fn();
  withViewTransition(change);
  expect(change).toHaveBeenCalledOnce();
});
