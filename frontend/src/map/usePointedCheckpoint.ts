import type { MapLibreMap, MapMouseEvent } from "maplibre-gl";
import { useEffect, useState } from "react";

import type { Checkpoint } from "../api";
import { checkpointAtMile, type Drive } from "./drive";
import { pixelsPerMile } from "./geometry";
import { nearestOnRoad } from "./road";
import { ROUTES } from "./roadLayers";

/** Half of a 44 pixel target for a finger. */
const FINGER_REACH_PX = 22;
const EXACT_REACH_PX = 9;

/**
 * The checkpoint that speaks for the chosen road under the pointer. A click on another route selects
 * that route.
 */
export function usePointedCheckpoint(
  map: MapLibreMap | null,
  drive: Drive | undefined,
  onSelectRoute: (index: number) => void,
): Checkpoint | null {
  const [checkpoint, setCheckpoint] = useState<Checkpoint | null>(null);

  useEffect(() => {
    if (!map || !drive) return;
    // Close by first, so that a finger can still pick one of two roads that run side by side.
    const isTouch = matchMedia("(pointer: coarse)").matches;
    const reaches = isTouch ? [EXACT_REACH_PX, FINGER_REACH_PX] : [EXACT_REACH_PX];

    /** The chosen road covers the others. */
    function findTarget({ point, lngLat }: MapMouseEvent) {
      const { mile, milesAway } = nearestOnRoad(drive!.road, [lngLat.lng, lngLat.lat]);
      const pixelsAway = milesAway * pixelsPerMile(lngLat.lat, map!.getZoom());
      for (const reach of reaches) {
        if (pixelsAway <= reach) return { checkpoint: checkpointAtMile(drive!, mile), routeIndex: undefined };
        const routeIndex = routeNear(map!, point, reach);
        if (routeIndex !== undefined) return { checkpoint: null, routeIndex };
      }
      return { checkpoint: null, routeIndex: undefined };
    }

    function handleMove(event: MapMouseEvent) {
      const target = findTarget(event);
      setCheckpoint(target.checkpoint);
      const isOverTrip = target.checkpoint !== null || target.routeIndex !== undefined;
      map!.getCanvas().style.cursor = isOverTrip ? "pointer" : "";
    }

    function handleClick(event: MapMouseEvent) {
      const target = findTarget(event);
      setCheckpoint(target.checkpoint);
      if (target.routeIndex !== undefined) onSelectRoute(target.routeIndex);
    }

    const handleLeave = () => setCheckpoint(null);
    map.on("mousemove", handleMove);
    map.on("click", handleClick);
    map.on("mouseout", handleLeave);
    return () => {
      map.off("mousemove", handleMove);
      map.off("click", handleClick);
      map.off("mouseout", handleLeave);
      setCheckpoint(null);
    };
  }, [map, drive, onSelectRoute]);

  return checkpoint;
}

/** The route whose line is drawn on top within reach of the pointer. */
function routeNear(
  map: MapLibreMap,
  { x, y }: MapMouseEvent["point"],
  reach: number,
): number | undefined {
  const box: [[number, number], [number, number]] = [
    [x - reach, y - reach],
    [x + reach, y + reach],
  ];
  return map.queryRenderedFeatures(box, { layers: [ROUTES] })[0]?.properties.index;
}
