export type Place = { name: string; lat: number; lon: number };

export type SpacingMiles = 5 | 10 | 25 | 50;

export type TripRequest = {
  origin: Place;
  destination: Place;
  departure: string;
  load_lb: number;
  spacing_miles: SpacingMiles;
};

/** 0 Low, 1 Moderate, 2 High, 3 Severe, 4 No Travel */
export type Risk = 0 | 1 | 2 | 3 | 4;

/** The condition that sets a risk level. */
export type Cause = "wind" | "rain" | "snow";

export type Badge = "Safest" | "Fastest";

export type Checkpoint = {
  lat: number;
  lon: number;
  mile: number;
  eta: string;
  risk: Risk;
  /** Null when the risk is Low. */
  cause: Cause | null;
  wind_mph: number;
  rain_in_hr: number;
  snow_in_hr: number;
};

export type Route = {
  badges: Badge[];
  distance_miles: number;
  duration_seconds: number;
  arrival: string;
  worst_risk: Risk;
  /** Miles at each risk level, indexed by Risk. */
  miles_by_risk: [number, number, number, number, number];
  points: [lat: number, lon: number][];
  checkpoints: Checkpoint[];
};

export type Heatmap = {
  start: string;
  /** Each point has one risk per hour, from hour 0 to hour 48. */
  points: { lat: number; lon: number; risks: Risk[] }[];
};

export type Trip = {
  can_travel: boolean;
  /** Why to take the best route, or why not to drive at all. */
  reason: string;
  /** Best route first. */
  routes: Route[];
  heatmap: Heatmap;
};

/** Far longer than the slowest trip, so that only a lost connection reaches it. */
const TRIP_TIMEOUT_MS = 90_000;
const FALLBACK_ERROR = "Something went wrong. Check your connection and try again.";

export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ q: query });
  const { places } = await requestJson<{ places: Place[] }>(`/api/places?${params}`, { signal });
  return places;
}

export function planTrip(request: TripRequest): Promise<Trip> {
  return requestJson<Trip>("/api/trips", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(TRIP_TIMEOUT_MS),
  });
}

async function requestJson<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;
  let body;
  try {
    response = await fetch(url, init);
    body = await response.json();
  } catch {
    throw new Error(FALLBACK_ERROR);
  }
  if (!response.ok) {
    // The hosting service answers in its own way when our server cannot.
    throw new Error(typeof body?.error === "string" ? body.error : FALLBACK_ERROR);
  }
  return body;
}
