import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef } from "react";

import type { Trip, TripRequest } from "../api";
import { CheckpointPopup } from "./CheckpointPopup";
import { planDrive } from "./drive";
import { createLabelPlacer } from "./placeLabels";
import { TimeCard } from "./TimeCard";
import { tripBounds } from "./tripGeoJson";
import { showCityNames, showDrive, showTrip } from "./tripLayers";
import { useMap } from "./useMap";
import { usePointedCheckpoint } from "./usePointedCheckpoint";

// Room for the truck, the names of the cities and the tags.
const FIT_PADDING = { top: 64, right: 64, left: 48 };
/** For the attribution. */
const SPACE_BELOW_CARD = 40;
const FIT_SPACE_ABOVE_CARD = 36;
/** Two places in one town should still show the town. */
const CLOSEST_FIT = 13;

type TripMapProps = {
  /** The question that the trip answers. */
  request: TripRequest | null;
  trip: Trip | null;
  selectedIndex: number;
  onSelectRoute: (index: number) => void;
};

export default function TripMap({
  request,
  trip,
  selectedIndex,
  onSelectRoute,
}: TripMapProps) {
  const { container, map } = useMap();
  const card = useRef<HTMLDivElement>(null);
  const drives = useMemo(() => trip?.routes.map(planDrive) ?? [], [trip]);
  const drive = drives[selectedIndex];
  const checkpoint = usePointedCheckpoint(map, drive, onSelectRoute);

  useEffect(() => {
    if (!map) return;
    showTrip(map, trip, drives);
    if (!trip) return;
    const bottom = card.current!.offsetHeight + SPACE_BELOW_CARD + FIT_SPACE_ABOVE_CARD;
    const padding = { ...FIT_PADDING, bottom };
    map.fitBounds(tripBounds(trip.routes), { padding, maxZoom: CLOSEST_FIT, duration: 0 });
  }, [map, trip, drives]);

  useEffect(() => {
    if (map) showDrive(map, drive);
  }, [map, drive]);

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
      {trip && drive && <TimeCard ref={card} map={map} trip={trip} drive={drive} />}
      {map && checkpoint && <CheckpointPopup map={map} checkpoint={checkpoint} />}
    </>
  );
}
