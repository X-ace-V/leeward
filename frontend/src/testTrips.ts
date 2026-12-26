import type { Checkpoint, Heatmap, Risk, Route, Trip } from "./api";

export function makeCheckpoint(changes: Partial<Checkpoint> = {}): Checkpoint {
  return {
    lat: 39.74,
    lon: -104.98,
    mile: 0,
    eta: "2026-12-28T14:00:00Z",
    risk: 0,
    cause: null,
    wind_mph: 12,
    rain_in_hr: 0,
    snow_in_hr: 0,
    ...changes,
  };
}

/** Denver to Omaha in calm weather, unless changed. */
export function makeRoute(changes: Partial<Route> = {}): Route {
  return {
    badges: [],
    distance_miles: 540,
    duration_seconds: 9 * 3600,
    arrival: "2026-12-28T23:00:00Z",
    worst_risk: 0,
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

/** Low risk for all 49 hours, unless given for each hour. Then wind is the cause. */
export function makeHeatPoint(
  lat: number,
  lon: number,
  risks: Risk[] = Array<Risk>(49).fill(0),
): Heatmap["points"][number] {
  return { lat, lon, risks, causes: risks.map((risk) => (risk ? "w" : "-")).join("") };
}

export function makeTrip(routes: Route[], changes: Partial<Trip> = {}): Trip {
  const heatmap = {
    start: "2026-12-28T14:00:00Z",
    points: [makeHeatPoint(39.74, -104.98), makeHeatPoint(41.26, -95.93)],
  };
  return { can_travel: true, reason: "It is the fastest.", routes, heatmap, ...changes };
}

/** Straight east along 40 degrees north, with a checkpoint every 25 miles and every half hour. */
export function makeStraightRoute(risks: Risk[], departure = "2026-12-28T14:20:00Z"): Route {
  const eta = (index: number) => new Date(Date.parse(departure) + index * 1_800_000).toISOString();
  const checkpoints = risks.map((risk, index) =>
    makeCheckpoint({
      lat: 40,
      lon: -100 + index / 2,
      mile: index * 25,
      eta: eta(index),
      risk,
      cause: risk ? "wind" : null,
    }),
  );
  return makeRoute({
    distance_miles: (risks.length - 1) * 25,
    arrival: eta(risks.length - 1),
    worst_risk: Math.max(...risks) as Risk,
    points: checkpoints.map(({ lat, lon }) => [lat, lon]),
    checkpoints,
  });
}
