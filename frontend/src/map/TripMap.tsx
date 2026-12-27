import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo } from "react";

import type { Trip, TripRequest } from "../api";
import type { PlayClock } from "../playClock";
import { CheckpointPopup } from "./CheckpointPopup";
import { planDrive } from "./drive";
import { planGlow } from "./glow";
import { createLiveTrip } from "./liveTrip";
import { MapLegend } from "./MapLegend";
import { createLabelPlacer, NO_LABELS } from "./placeLabels";
import { tripBounds } from "./tripGeoJson";
import { showDrive, showLabels, showTrip } from "./tripLayers";
import { useMap } from "./useMap";
import { usePointedCheckpoint } from "./usePointedCheckpoint";

// Room for the truck, its weather, the names of the cities and the legend.
const FIT_PADDING = { top: 90, right: 84, bottom: 216, left: 70 };
const SMALL_FIT_PADDING = { top: 42, right: 50, bottom: 62, left: 50 };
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
  const glow = useMemo(() => (trip ? planGlow(drives, trip.heatmap) : []), [drives, trip]);
  const drive = drives[selectedIndex];
  const checkpoint = usePointedCheckpoint(map, drive, onSelectRoute);

  useEffect(() => {
    if (!map) return;
    showTrip(map, trip, drives, glow);
    if (!trip) return;
    const fit = () => {
      const isSmall = matchMedia("(max-width: 799px)").matches;
      map.fitBounds(tripBounds(trip.routes), {
        padding: isSmall ? SMALL_FIT_PADDING : FIT_PADDING,
        maxZoom: CLOSEST_FIT,
        duration: 0,
      });
    };
    fit();
    // Or turning a phone would leave the ends of the trip outside the map.
    map.on("resize", fit);
    return () => {
      map.off("resize", fit);
    };
  }, [map, trip, drives, glow]);

  useEffect(() => {
    if (map) showDrive(map, drive);
  }, [map, drive]);

  useEffect(() => {
    if (!map || !trip || !clock) return;
    const live = createLiveTrip(map, trip, drives, glow, clock);
    map.once("idle", clock.autoplay);
    return () => {
      map.off("idle", clock.autoplay);
      live.remove();
    };
  }, [map, trip, drives, glow, clock]);

  const placeLabels = useMemo(
    () => map && trip && request && createLabelPlacer(map, drives, request),
    [map, trip, drives, request],
  );
  useEffect(() => {
    if (!map) return;
    const update = () => showLabels(map, placeLabels?.(selectedIndex) ?? NO_LABELS);
    update();
    map.on("moveend", update);
    return () => {
      map.off("moveend", update);
    };
  }, [map, placeLabels, selectedIndex]);

  return (
    <>
      <div ref={container} className={map ? "map-canvas is-ready" : "map-canvas"} />
      {trip && <MapLegend trip={trip} />}
      {map && checkpoint && <CheckpointPopup map={map} checkpoint={checkpoint} />}
    </>
  );
}
