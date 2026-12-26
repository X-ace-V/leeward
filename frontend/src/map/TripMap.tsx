import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef } from "react";

import type { Trip, TripRequest } from "../api";
import type { PlayClock } from "../playClock";
import { CheckpointPopup } from "./CheckpointPopup";
import { planDrive } from "./drive";
import { createLiveTrip } from "./liveTrip";
import { createLabelPlacer } from "./placeLabels";
import { tripBounds } from "./tripGeoJson";
import { showCityNames, showDrive, showTrip } from "./tripLayers";
import { useMap } from "./useMap";
import { usePointedCheckpoint } from "./usePointedCheckpoint";

// Room for the trucks, their weather and the names of the cities.
const FIT_PADDING = { top: 90, right: 84, bottom: 84, left: 70 };
const SMALL_FIT_PADDING = { top: 44, right: 50, bottom: 66, left: 50 };
/** Two places in one town should still show the town. */
const CLOSEST_FIT = 13;

type TripMapProps = {
  /** The question that the trip answers. */
  request: TripRequest | null;
  trip: Trip | null;
  /** The time on the trip. It belongs to this trip and comes and goes with it. */
  clock: PlayClock | null;
  selectedIndex: number;
  onSelectRoute: (index: number) => void;
};

export default function TripMap({
  request,
  trip,
  clock,
  selectedIndex,
  onSelectRoute,
}: TripMapProps) {
  const { container, map } = useMap();
  const drives = useMemo(() => trip?.routes.map(planDrive) ?? [], [trip]);
  const drive = drives[selectedIndex];
  const checkpoint = usePointedCheckpoint(map, drive, onSelectRoute);
  const liveTrip = useRef<ReturnType<typeof createLiveTrip>>(null);
  const latestIndex = useRef(selectedIndex);

  useEffect(() => {
    if (!map) return;
    showTrip(map, trip, drives);
    if (!trip) return;
    const isSmall = matchMedia("(max-width: 799px)").matches;
    map.fitBounds(tripBounds(trip.routes), {
      padding: isSmall ? SMALL_FIT_PADDING : FIT_PADDING,
      maxZoom: CLOSEST_FIT,
      duration: 0,
    });
  }, [map, trip, drives]);

  useEffect(() => {
    if (map) showDrive(map, drive);
  }, [map, drive]);

  useEffect(() => {
    latestIndex.current = selectedIndex;
    liveTrip.current?.choose(selectedIndex);
  }, [selectedIndex]);

  // Another choice changes what is already moving, and must not start it anew.
  useEffect(() => {
    if (!map || !trip || !clock) return;
    const live = createLiveTrip(map, trip, drives, clock, latestIndex.current);
    liveTrip.current = live;
    map.once("idle", clock.autoplay);
    return () => {
      map.off("idle", clock.autoplay);
      live.remove();
      liveTrip.current = null;
    };
  }, [map, trip, drives, clock]);

  const placeLabels = useMemo(
    () => map && trip && request && createLabelPlacer(map, trip, request),
    [map, trip, request],
  );
  useEffect(() => {
    if (!map) return;
    const update = () => showCityNames(map, placeLabels?.(selectedIndex) ?? []);
    update();
    map.on("zoomend", update);
    return () => {
      map.off("zoomend", update);
    };
  }, [map, placeLabels, selectedIndex]);

  return (
    <>
      <div ref={container} className={map ? "map-canvas is-ready" : "map-canvas"} />
      {map && checkpoint && <CheckpointPopup map={map} checkpoint={checkpoint} />}
    </>
  );
}
