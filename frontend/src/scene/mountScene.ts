import { contextOf, resizeLayer } from "./canvas";
import { type ComposedScene, composeScene } from "./composeScene";

/** In CSS pixels a second. Everything that moves with the road follows from this. */
const TRUCK_SPEED = 64;
/** How many times as fast the truck drives while it hurries, and how soon it gets there. */
const HURRY = 2;
const EASE_PER_SECOND = 1.6;
/** In seconds. A pause must not make the scene jump when it goes on. */
const LONGEST_FRAME = 0.1;
/** The moment shown first, and always to people who ask for less motion. */
const STILL_TIME = 124;
/** In milliseconds. While a window is dragged to a new size, the scene drives on at the old one. */
const RESIZE_PAUSE = 150;

/**
 * Fills the container with the moving scene, and lays the element for the lettering where the name on the trailer is.
 * Call the returned function to stop and remove the scene.
 */
export function mountScene(container: HTMLElement, lettering: HTMLElement, isHurrying: () => boolean): () => void {
  const stillness = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  const context = contextOf(canvas);
  let draw: ComposedScene["draw"] = () => {};
  let time = STILL_TIME;
  let distance = STILL_TIME * TRUCK_SPEED;
  let pace = 1;
  let composedWidth = 0;
  let onScreen = true;
  let previousTick: number | undefined;
  let request = 0;
  let resizeTimer = 0;

  function tick(now: number) {
    const elapsed = Math.min(LONGEST_FRAME, (now - (previousTick ?? now)) / 1000);
    previousTick = now;
    time += elapsed;
    pace += ((isHurrying() ? HURRY : 1) - pace) * elapsed * EASE_PER_SECOND;
    distance += elapsed * TRUCK_SPEED * pace;
    draw(time, distance);
    request = requestAnimationFrame(tick);
  }

  function driveOrPause() {
    cancelAnimationFrame(request);
    previousTick = undefined;
    if (onScreen && !document.hidden && !stillness.matches) request = requestAnimationFrame(tick);
  }

  function compose() {
    const { clientWidth: width, clientHeight: height } = container;
    // A phone's address bar and a hidden container also report a new size.
    if (width === 0 || width === composedWidth) return;
    composedWidth = width;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    resizeLayer(canvas, width, height);
    const scene = composeScene(context, width, height);
    draw = scene.draw;
    draw(time, distance);
    lettering.hidden = false;
    // From the middle, as the canvas is, for while the window changes its size.
    lettering.style.left = `calc(50% + ${scene.lettering.left - width / 2}px)`;
    lettering.style.width = `${scene.lettering.width}px`;
    lettering.style.bottom = `${height - scene.lettering.foot}px`;
  }

  const resizing = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    if (composedWidth === 0) compose();
    else resizeTimer = window.setTimeout(compose, RESIZE_PAUSE);
  });
  const watching = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1)?.isIntersecting ?? true;
    driveOrPause();
  });
  container.append(canvas);
  resizing.observe(container);
  watching.observe(container);
  document.addEventListener("visibilitychange", driveOrPause);
  stillness.addEventListener("change", driveOrPause);

  return () => {
    cancelAnimationFrame(request);
    clearTimeout(resizeTimer);
    resizing.disconnect();
    watching.disconnect();
    document.removeEventListener("visibilitychange", driveOrPause);
    stillness.removeEventListener("change", driveOrPause);
    canvas.remove();
  };
}
