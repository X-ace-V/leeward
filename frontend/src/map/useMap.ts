import { MapLibreMap, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";

import { addTripLayers } from "./tripLayers";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const CONTINENTAL_US: [number, number, number, number] = [-125, 24, -66, 50];

// MapLibre looks for its worker beside its own file, which bundling moves.
setWorkerUrl(workerUrl);

/** Creates one map for the life of the component. The map is null until it can take data. */
export function useMap() {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);

  useEffect(() => {
    const newMap = new MapLibreMap({
      container: container.current!,
      style: STYLE_URL,
      bounds: CONTINENTAL_US,
      attributionControl: { compact: false },
      dragRotate: false,
    });
    newMap.touchZoomRotate.disableRotation();
    newMap.addControl(new NavigationControl({ showCompass: false }));
    newMap.on("style.load", () => {
      addTripLayers(newMap);
      setMap(newMap);
    });
    return () => {
      setMap(null);
      newMap.remove();
    };
  }, []);

  return { container, map };
}
