import type { MapLibreMap, MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Checkpoint, Trip } from "../api";
import { CheckpointPopup } from "./CheckpointPopup";
import { ForecastSlider } from "./ForecastSlider";
import { RiskLegend } from "./RiskLegend";
import { tripBounds } from "./tripGeoJson";
import { CHECKPOINTS, ROUTES, showSelectedRoute, showTrip } from "./tripLayers";
import { useMap } from "./useMap";

const TAP_REACH_PX = 8;
// Keeps the trip clear of the zoom buttons.
const FIT_PADDING = { top: 56, right: 56, left: 40 };
// The attribution below the key, and some air above it.
const FIT_SPACE_AROUND_KEY = 72;

type TripMapProps = {
  trip: Trip | null;
  selectedIndex: number;
  onSelectRoute: (index: number) => void;
};

export default function TripMap({ trip, selectedIndex, onSelectRoute }: TripMapProps) {
  const { container, map } = useMap();
  const key = useRef<HTMLDivElement>(null);
  const [chosenCheckpoint, setChosenCheckpoint] = useState<Checkpoint | null>(null);
  const closePopup = useCallback(() => setChosenCheckpoint(null), []);
  const selectedRoute = trip?.routes[selectedIndex];

  useEffect(() => {
    if (!map) return;
    showTrip(map, trip);
    if (!trip) return;
    const bottom = key.current!.offsetHeight + FIT_SPACE_AROUND_KEY;
    map.fitBounds(tripBounds(trip.routes), { padding: { ...FIT_PADDING, bottom }, duration: 600 });
  }, [map, trip]);

  useEffect(() => {
    if (map) showSelectedRoute(map, selectedRoute, selectedIndex);
  }, [map, selectedRoute, selectedIndex]);

  useEffect(() => {
    if (!map) return;

    function handleClick({ point }: MapMouseEvent) {
      const checkpointIndex = nearbyIndex(map!, point, CHECKPOINTS);
      const routeIndex = nearbyIndex(map!, point, ROUTES);
      setChosenCheckpoint(selectedRoute?.checkpoints[checkpointIndex ?? -1] ?? null);
      if (checkpointIndex === undefined && routeIndex !== undefined) onSelectRoute(routeIndex);
    }

    function handleMouseMove({ point }: MapMouseEvent) {
      const isOverTrip =
        nearbyIndex(map!, point, CHECKPOINTS) !== undefined ||
        nearbyIndex(map!, point, ROUTES) !== undefined;
      map!.getCanvas().style.cursor = isOverTrip ? "pointer" : "";
    }

    map.on("click", handleClick);
    map.on("mousemove", handleMouseMove);
    return () => {
      map.off("click", handleClick);
      map.off("mousemove", handleMouseMove);
    };
  }, [map, selectedRoute, onSelectRoute]);

  return (
    <>
      <div ref={container} className="map-canvas" />
      {trip && (
        <div ref={key} className="map-key">
          {map && <ForecastSlider map={map} trip={trip} />}
          <RiskLegend />
        </div>
      )}
      {/* A checkpoint of another route stays chosen in state, but its dot is gone. */}
      {map && chosenCheckpoint && selectedRoute?.checkpoints.includes(chosenCheckpoint) && (
        <CheckpointPopup map={map} checkpoint={chosenCheckpoint} onClose={closePopup} />
      )}
    </>
  );
}

/** The index of the feature drawn on top within reach of a fingertip. */
function nearbyIndex(
  map: MapLibreMap,
  { x, y }: MapMouseEvent["point"],
  layer: string,
): number | undefined {
  const box: [[number, number], [number, number]] = [
    [x - TAP_REACH_PX, y - TAP_REACH_PX],
    [x + TAP_REACH_PX, y + TAP_REACH_PX],
  ];
  return map.queryRenderedFeatures(box, { layers: [layer] })[0]?.properties.index;
}
