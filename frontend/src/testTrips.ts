import type { Checkpoint, Route, Trip } from "./api";

export function makeCheckpoint(changes: Partial<Checkpoint> = {}): Checkpoint {
  return {
    lat: 39.74,
    lon: -104.98,
    mile: 0,
    eta: "2026-12-28T14:00:00Z",
    risk: 0,
    wind_mph: 12,
    rain_in_hr: 0,
    snow_in_hr: 0,
    ...changes,
  };
}

/** Denver to Omaha in calm weather, unless changed. */
export function makeRoute(changes: Partial<Route> = {}): Route {
  return {
    distance_miles: 540,
    duration_seconds: 9 * 3600,
    arrival: "2026-12-28T23:00:00Z",
    worst_risk: 0,
    average_risk: 0,
    miles_by_risk: [540, 0, 0, 0, 0],
    points: [
      [39.74, -104.98],
      [41.26, -95.93],
    ],
    checkpoints: [
      makeCheckpoint(),
      makeCheckpoint({ lat: 41.26, lon: -95.93, mile: 540, eta: "2026-12-28T23:00:00Z" }),
    ],
    ...changes,
  };
}

export function makeTrip(routes: Route[], changes: Partial<Trip> = {}): Trip {
  return { can_travel: true, routes, heatmap: { start: "", points: [] }, ...changes };
}
