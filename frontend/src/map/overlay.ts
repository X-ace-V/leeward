import type { MapLibreMap } from "maplibre-gl";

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
  let scale = 1;

  function fit() {
    const { clientWidth, clientHeight } = map.getContainer();
    scale = Math.min(devicePixelRatio, SHARPEST);
    canvas.width = Math.round(clientWidth * scale);
    canvas.height = Math.round(clientHeight * scale);
  }
  fit();
  map.on("resize", fit);

  return {
    context,
    clear() {
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
    },
    remove() {
      map.off("resize", fit);
      canvas.remove();
    },
  };
}
