import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";

import type { Trip } from "../api";
import { NAMED_BY_TRIP } from "./calmStyle";
import type { Drive } from "./drive";
import type { GlowPiece } from "./glow";
import { addGlowLayers, setGlow } from "./glowLayer";
import { addLabelLayers, CITIES } from "./labelLayers";
import type { CityLabel } from "./placeLabels";
import { addRoadLayers, ROAD, ROUTE_RISKS, ROUTES } from "./roadLayers";
import { cityNames, collect, riskyStretches, roadStretches, routeLines } from "./tripGeoJson";

/** Adds the trip's layers, empty until they are given something to show. */
export function addTripLayers(map: MapLibreMap) {
  addGlowLayers(map);
  for (const id of [ROUTES, ROUTE_RISKS, ROAD, CITIES]) {
    map.addSource(id, { type: "geojson", data: collect([]) });
  }
  addRoadLayers(map);
  addLabelLayers(map);
}

export function showTrip(map: MapLibreMap, trip: Trip | null, drives: Drive[], glow: GlowPiece[]) {
  const routes = trip?.routes ?? [];
  setGlow(map, glow);
  source(map, ROUTES).setData(routeLines(routes));
  source(map, ROUTE_RISKS).setData(riskyStretches(drives));
}

/** Draws the chosen road over its own thin line, so that switching redraws only this one. */
export function showDrive(map: MapLibreMap, drive: Drive | undefined) {
  source(map, ROAD).setData(drive ? roadStretches(drive) : collect([]));
}

export function showCityNames(map: MapLibreMap, cities: CityLabel[]) {
  map.setGlobalStateProperty(
    NAMED_BY_TRIP,
    cities.map(({ name }) => name),
  );
  source(map, CITIES).setData(cityNames(cities));
}

function source(map: MapLibreMap, id: string): GeoJSONSource {
  return map.getSource<GeoJSONSource>(id)!;
}
