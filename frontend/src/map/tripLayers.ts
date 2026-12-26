import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";

import type { Route, Trip } from "../api";
import { NAMED_BY_TRIP } from "./calmStyle";
import type { Drive } from "./drive";
import { addHeatLayer, setHeatVisible } from "./heatLayer";
import { addLabelLayers, CITIES, TAGS } from "./labelLayers";
import type { CityLabel, TagLabel } from "./placeLabels";
import { addRoadLayers, DOTS, ROAD, ROUTES } from "./roadLayers";
import {
  checkpointDots,
  cityNames,
  collect,
  roadStretches,
  routeLines,
  routeTags,
} from "./tripGeoJson";

/** Adds the trip's layers, empty until they are given something to show. */
export function addTripLayers(map: MapLibreMap) {
  addHeatLayer(map);
  for (const id of [ROUTES, ROAD, DOTS, TAGS, CITIES]) {
    map.addSource(id, { type: "geojson", data: collect([]) });
  }
  addRoadLayers(map);
  addLabelLayers(map);
}

export function showTrip(map: MapLibreMap, trip: Trip | null) {
  const routes = trip?.routes ?? [];
  setHeatVisible(map, trip !== null);
  source(map, ROUTES).setData(routeLines(routes));
}

/** Draws the chosen road over its own quiet line, so that switching redraws only this one. */
export function showDrive(map: MapLibreMap, drive: Drive | undefined) {
  source(map, ROAD).setData(drive ? roadStretches(drive) : collect([]));
  source(map, DOTS).setData(drive ? checkpointDots(drive) : collect([]));
}

export function showLabels(
  map: MapLibreMap,
  routes: Route[],
  { cities, tags }: { cities: CityLabel[]; tags: TagLabel[] },
) {
  map.setGlobalStateProperty(
    NAMED_BY_TRIP,
    cities.map(({ name }) => name),
  );
  source(map, CITIES).setData(cityNames(cities));
  source(map, TAGS).setData(routeTags(tags, routes));
}

function source(map: MapLibreMap, id: string): GeoJSONSource {
  return map.getSource<GeoJSONSource>(id)!;
}
