import { flushSync } from "react-dom";

/**
 * Animates a change of the page, or makes it at once where that is not possible or not wanted.
 * React is done with the change when it resolves, and the page is still again.
 */
export async function withViewTransition(change: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    flushSync(change);
    return;
  }
  // The browser compares the page before and after, so React must be done when this returns.
  const transition = document.startViewTransition(() => flushSync(change));
  // Fails when the tab is in the background, where the change still happens, only unseen.
  transition.ready.catch(() => {});
  await transition.finished;
}
