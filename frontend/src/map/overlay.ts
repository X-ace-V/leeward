import type { MapLibreMap } from "maplibre-gl";

import type { Box } from "./boxes";

/** More pixels than this cost much and show nothing. */
const SHARPEST = 2;

/** A canvas of our own over the map, below its buttons. Null where the browser cannot draw. */
export function createOverlay(map: MapLibreMap) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;
  canvas.className = "map-overlay";
  canvas.ariaHidden = "true";
  map.getCanvasContainer().after(canvas);
  const view: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  let scale = 1;

  function fit() {
    const { clientWidth, clientHeight } = map.getContainer();
    scale = Math.min(devicePixelRatio, SHARPEST);
    [view.right, view.bottom] = [clientWidth, clientHeight];
    canvas.width = Math.round(clientWidth * scale);
    canvas.height = Math.round(clientHeight * scale);
  }
  fit();
  map.on("resize", fit);

  return {
    context,
    /** What can be seen, in the pixels of the page. */
    view,
    clear() {
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, view.right, view.bottom);
    },
    remove() {
      map.off("resize", fit);
      canvas.remove();
    },
  };
}
