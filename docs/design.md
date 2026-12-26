# Design

A driver answers four questions (from, to, when, load) and gets one plain answer: which route to take.
No accounts, no database, no paid services.

## Backend modules (`backend/trips`)

| File | Job |
|---|---|
| `types.py` | Shared data types and `TripError` |
| `risk.py` | Risk level for one checkpoint |
| `tomtom.py` | `search_places(query) -> list[Place]`, `fetch_routes(origin, destination, departure, load_lb) -> list[Route]` |
| `checkpoints.py` | `place_checkpoints(route, departure, spacing_miles) -> list[Checkpoint]`, `simplify(points) -> list[Point]` |
| `weather.py` | `fetch_forecasts(points, start, end) -> dict[Point, Forecast]` |
| `scoring.py` | `summarise(risks, checkpoints, duration_seconds) -> RouteScore`, `rank(scores) -> list[int]` (route indexes, best first) |
| `planner.py` | Joins the modules above into one trip result |
| `views.py` | Checks input, calls the planner, returns JSON |

Only `tomtom.py` and `weather.py` use the network. Tests replace their HTTP calls, so tests never go online.

## Decisions

- **Boundaries:** a value shared by two levels takes the higher one. Rain of exactly 1.00 and snow of
  exactly 3.0 in/hr stay Severe, because No Travel is written as ">".
- **Wind** is sustained wind at 10 m, not gusts. **Rain** is Open-Meteo `rain + showers`.
- **Checkpoints** sit at mile 0, every 10, 25 or 50 miles, and at the destination.
  Each one stands for the road halfway to its neighbours, so checkpoint miles add up to the route length.
- **ETAs** use TomTom's travel time along the route, not an average speed. Rest stops are not included.
- **Weather hour:** the first full hour at or after the ETA, since hourly rain and snow cover the hour before.
- **Shared weather:** places in the same 0.1 degree cell (about 7 miles) share one forecast, taken at
  the middle of the cell. This saves calls to Open-Meteo.
- **Missing weather** is an error. It never counts as Low.
- **Ranking**, lowest first: No Travel miles, Severe miles, High miles, average risk, travel time.
  Miles are rounded to whole miles and average risk (weighted by miles) to one decimal, so tiny
  differences do not outweigh a much faster route.
  Any No Travel or Severe stretch counts as at least 1 mile, so a short one never rounds away.
- **No safe route:** if every route has No Travel miles, the app says not to go.
- **Truck weight** sent to TomTom is the load plus 35,000 lb for an empty tractor and trailer.
- **Three routes:** when TomTom finds fewer, we ask again for a route that avoids a square around the
  middle of each route found (reaching 5% of the trip's miles, at most 45, each way). TomTom may
  still cross a square when no other road is practical. We leave out such a route, or one that takes over
  twice the first route's time, and show fewer than three.
- **Borders:** every request asks TomTom to avoid border crossings. It still crosses when the trip needs it.
- **Departure** must be from now to 12 days ahead, so the heatmap always fits the forecast, which ends at
  23:00 UTC 15 days from today. A drive of about three days or more that leaves near the limit can run
  past that end. The app then asks the driver to leave sooner.
- **Heatmap** hours 0 to 48 count from the first full hour at or after departure (`heatmap.start`).
  It reuses the checkpoint forecasts, so it costs no extra calls. Its points are rounded to 2 decimals
  (about half a mile), so routes that share a road share points.
  The browser fills the space between points by distance and fades out at the checkpoint spacing plus
  35 miles. Crowded points count for less, so roads shared by several routes do not look more dangerous.

## API

`GET /api/places?q=denver` returns `{"places": [{"name", "lat", "lon"}]}`

`POST /api/trips`

    {"origin": {"name", "lat", "lon"}, "destination": {"name", "lat", "lon"},
     "departure": "2026-12-28T14:00:00Z", "load_lb": 30000, "spacing_miles": 25}

returns

    {"can_travel": true,
     "routes": [{
        "distance_miles", "duration_seconds", "arrival",
        "worst_risk", "average_risk",
        "miles_by_risk": [low, moderate, high, severe, no_travel],
        "points": [[lat, lon], ...],
        "checkpoints": [{"lat", "lon", "mile", "eta", "risk", "wind_mph", "rain_in_hr", "snow_in_hr"}]
     }],
     "heatmap": {"start": "2026-12-28T14:00:00Z", "points": [{"lat", "lon", "risks": [49 numbers]}]}}

Routes come best first. Risk is a number: 0 Low, 1 Moderate, 2 High, 3 Severe, 4 No Travel.
Times are ISO 8601 in UTC. Errors return `{"error": "A sentence the driver can act on."}`.

## Rules for code

- Small modules with one job. Clear names. Comments only say why.
- Every feature has tests, and they pass before the next one starts.
- A commit has at most 300 changed lines, not counting lockfiles.
