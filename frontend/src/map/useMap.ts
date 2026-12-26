import { type ErrorEvent, MapLibreMap, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";

import { calmStyle } from "./calmStyle";
import { addTripLayers } from "./tripLayers";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const CONTINENTAL_US: [number, number, number, number] = [-125, 24, -66, 50];

// MapLibre looks for its worker beside its own file, which bundling moves.
setWorkerUrl(workerUrl);

/** Creates one map for the life of the component. The map is null until it can take data. */
export function useMap() {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [styleError, setStyleError] = useState<ErrorEvent["error"] | null>(null);

  useEffect(() => {
    const newMap = new MapLibreMap({
      container: container.current!,
      bounds: CONTINENTAL_US,
      attributionControl: { compact: false },
      // The trucks and the weather are drawn for a map that lies flat, with north at the top.
      dragRotate: false,
      maxPitch: 0,
    });
    newMap.touchZoomRotate.disableRotation();
    newMap.keyboard.disableRotation();
    newMap.addControl(new NavigationControl({ showCompass: false }));
    // Only the style itself can fail before it has loaded. Later errors, such as a missing tile,
    // leave a map that still works.
    const handleStyleError = ({ error }: ErrorEvent) => setStyleError(error);
    newMap.on("error", handleStyleError);
    // Once, because the map restores its own layers when the browser has taken its drawing space away.
    newMap.once("style.load", () => {
      newMap.off("error", handleStyleError);
      addTripLayers(newMap);
      setMap(newMap);
    });
    newMap.setStyle(STYLE_URL, { transformStyle: (_, style) => calmStyle(style) });
    return () => {
      setMap(null);
      newMap.remove();
    };
  }, []);

  // Thrown while rendering, so that MapBoundary shows its message.
  if (styleError) throw styleError;
  return { container, map };
}
