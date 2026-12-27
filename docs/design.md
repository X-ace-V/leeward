# Design

A driver answers four questions (from, to, when, load) and gets one plain answer: which route to take.
No accounts, no database, no paid services.

## Backend modules (`backend/trips`)

| File | Job |
|---|---|
| `types.py` | Shared data types and `TripError` |
| `risk.py` | Risk level for one checkpoint, and the weather that causes it |
| `tomtom.py` | `search_places(query) -> list[Place]`, `fetch_routes(origin, destination, departure, load_lb) -> list[Route]` |
| `checkpoints.py` | `place_checkpoints(route, departure, spacing_miles) -> list[Checkpoint]`, `simplify(points) -> list[Point]` |
| `weather.py` | `fetch_forecasts(points, start, end) -> dict[Point, Forecast]` |
| `scoring.py` | `summarise(hazards, checkpoints, duration_seconds) -> RouteScore`, `rank(scores) -> list[int]` (route indexes, best first) |
| `answer.py` | `explain(scores)`, the sentence under the answer, and `badges(scores)` for each route |
| `planner.py` | Joins the modules above into one trip result |
| `views.py` | Checks input, calls the planner, returns JSON |

Only `tomtom.py` and `weather.py` use the network. Tests replace their HTTP calls, so tests never go online.

## Risk levels

Each weather check gets the level of its worst condition. Below Moderate it is Low.

| From | Moderate | High | Severe | No Travel |
|---|---|---|---|---|
| Wind (mph) | 25 | 35 | 45 | 55 |
| Rain (in/hr) | 0.10 | 0.25 | 0.50 | over 1.00 |
| Snow (in/hr) | 0.5 | 1.0 | 2.0 | over 3.0 |

A heavy load makes wind worse: over 30,000 lb Severe wind becomes No Travel, and over 40,000 lb High wind
becomes Severe.

## Decisions

- **Boundaries:** a value shared by two levels takes the higher one. Rain of exactly 1.00 and snow of
  exactly 3.0 in/hr stay Severe, because No Travel is written as ">".
- **Wind** is sustained wind at 10 m, not gusts. **Rain** is Open-Meteo `rain + showers`.
- **Checkpoints** sit at mile 0, every 5, 10, 25 or 50 miles, and at the destination.
  Each one stands for the road halfway to its neighbours, so checkpoint miles add up to the route length.
- **ETAs** use TomTom's travel time along the route, not an average speed. Rest stops are not included.
- **Weather hour:** the hour that begins or runs at the ETA. Its rain and snow are totals for that hour. Wind is a
  reading, so the stronger of the readings at its start and end counts.
- **Shared weather:** places in the same 0.1 degree cell (about 7 miles) share one forecast, taken at
  the middle of the cell. This saves calls to Open-Meteo, which is free for non-commercial use up to 600
  places a minute, 5,000 an hour and 10,000 a day. A coast-to-coast trip checked every 25 miles takes about 330.
  When a trip touches more than 550 cells, the cells grow a tenth of a degree at a time until it fits.
  Three coast-to-coast routes checked every 5 or 10 miles use cells of 0.3 degrees (about 20 miles).
- **Weather cache:** a forecast is kept for 30 minutes in the memory of the server that fetched it. Vercel can run
  several servers and stops quiet ones, so a repeated search may fetch again.
- **Missing weather** is an error. It never counts as Low.
- **Cause:** the condition that sets the risk level: wind, rain or snow. When two set the same level, snow
  goes before rain and rain before wind. Low risk has no cause. The load decides how much wind counts, so
  only the server can tell the cause.
- **Ranking**, lowest first: No Travel miles, Severe miles, High miles, average risk, travel time.
  Miles are rounded to whole miles and average risk (weighted by miles) to two decimals, so tiny
  differences do not outweigh a much faster route.
  Any No Travel or Severe stretch counts as at least 1 mile, so a short one never rounds away.
- **No safe route:** if every route has No Travel miles, the app says not to go.
- **The reason** is one sentence from the server, which knows why a route won. It compares the best route with
  the fastest one, because that is the one a driver would take without us. See the table below.
- **Badges:** "Fastest" has a shorter time than every other route, in whole minutes. "Safest" is the best route
  if risk, not time, put it ahead of every other one. A tie earns no badge. Neither does a single route, nor
  a trip where no route is safe.
- **Truck weight** sent to TomTom is the load plus 35,000 lb for an empty tractor and trailer.
- **Three routes, short trips:** under 1,200 miles in a straight line, one request asks TomTom for three routes.
- **Three routes, long trips:** the same request can take over 20 seconds from coast to coast. One truck route
  takes about 9, and three car routes about 5. So we ask for both at once, then for a truck route past the middle
  of each car route, again all at once. Every route shown is a truck route. The car routes only show which ways exist.
  Of two routes with nearly the same middle, only the faster one stays.
- **One failed request** on a long trip does not end the search, as long as another truck route came back.
- **Fewer than three:** we ask again for a route that avoids a square around the
  middle of each route found (reaching 5% of the trip's miles, at most 45, each way). TomTom may
  still cross a square when no other road is practical. We leave out such a route, or one that takes over
  twice the first route's time, and show fewer than three.
- **Borders:** every request asks TomTom to avoid border crossings. It still crosses when the trip needs it.
- **Busy map service:** TomTom allows about 5 requests a second for free. A refused request is sent once more after
  a second.
- **Departure** must be from now (with 5 minutes to fill in the form) to 12 days ahead, so the heatmap always fits the forecast, which ends at
  23:00 UTC 15 days from today. A drive of about three days or more that leaves near the limit can run
  past that end. The app then asks the driver to leave sooner.
- **Heatmap** hours 0 to 48 count from the first full hour after departure (`heatmap.start`).
  It reuses the checkpoint forecasts, so it costs no extra calls. Its points are rounded to 2 decimals
  (about half a mile), so routes that share a road share points. Where two forecasts meet at one point, the worse one counts.
  The browser shows it as a glow along the roads only, because we know nothing about the land between them.

### How the reason is chosen

All numbers are rounded as in the ranking, and times to whole minutes, so the sentence agrees with the page.

| The best route | The reason |
|---|---|
| Is not safe either | Every route goes through weather that is too dangerous for your truck and load. Try leaving at another time. |
| Is the only one | It is the only truck route we found. |
| Is the fastest, all are Low | It is the fastest, and the weather is fine on every route. |
| Is the fastest, same risk as all others | It is the fastest, and the weather risk is about the same on every route. |
| Is the fastest, less risk than all others | It is the fastest, and also the safest. |
| Is the fastest, less risk than some others | It is the fastest, and no other route is safer. |
| Is slower, has none of the deciding risk | It takes 1 h 41 min longer than Route 3, but avoids 90 miles of Severe risk in snow. |
| Is slower, has less of the deciding risk | It takes 20 min longer than Route 2, but has 40 instead of 130 miles of High risk in snow. |
| Is slower, wins on average risk | It takes 10 min longer than Route 2, but the weather risk is lower on average. |

- When another route takes the same number of minutes, "the fastest" becomes "as fast as any route".
- The deciding risk is the first of No Travel, Severe and High where the two routes differ.
- The weather is named if it causes all those miles, or as "mostly in snow" if it causes over half. Both routes
  must agree, if both have such miles. High risk that rounds to 0 miles is "under 1".

## The page (`frontend/src`)

| File | Job |
|---|---|
| `App.tsx` | The search, from the form to the answer |
| `api.ts` | Calls to the backend, and the types of its replies |
| `TripForm.tsx`, `PlaceField.tsx`, `DepartureField.tsx`, `Field.tsx` | The four questions |
| `tripDraft.ts`, `usePlaceSearch.ts` | Check the answers, and suggest places while the driver types |
| `EndlessRoad.tsx`, `SearchStatus.tsx` | What shows during a search |
| `TripSummary.tsx`, `TripAnswer.tsx` | The trip, and which route to take |
| `risk.ts`, `wording.ts` | Names and colors of the risk levels, and how times and numbers read |

## The scene (`frontend/src/scene`)

The landing page shows a truck driving through wind, rain and snow, drawn with small characters on a
canvas. It carries the name, so the page's heading is there only for screen readers.
On the results page the heading shows the same letters (`Wordmark.tsx`, from `logotype.ts`).

| File | Job |
|---|---|
| `Scene.tsx` | Loads the scene after the form. Without a canvas, the page works without it |
| `mountScene.ts` | The clock: adds up time and distance, pauses, and follows the width of the page |
| `composeScene.ts` | Lays everything out from back to front |
| `truck.ts` | The moving truck, from `truckShape.ts` (outlines), `truckPainting.ts` (greys), `truckBody.ts` and `truckWheel.ts` |
| `logotype.ts` | The letters on the trailer, as our own vector shapes |
| `mountains.ts`, `pines.ts`, `road.ts`, `sprites.ts`, `veil.ts` | The land |
| `weather.ts`, `clouds.ts`, `wind.ts`, `sky.ts` | A weather cycle of 60 seconds, and the calm air around the truck |
| `ascii.ts`, `characters.ts` | Turn a painting into characters |
| `pen.ts`, `canvas.ts`, `noise.ts` | Letters along a line, sharp canvases, repeatable chance |

- **Surfaces** are painted in grey with normal canvas paths. Each cell of the painting becomes the
  character that is as dark. **Outlines** are small letters set along the path, so they have no steps.
- **Prepared once, then moved.** Pictures are made once for each page width. A frame only places them.
- **One clock.** Everything follows from time and distance, which only ever grow. A new width prepares
  new pictures but keeps both, so the truck drives on from where it was. During a search it drives twice as fast.
- **Sharpness:** fast layers move by whole screen pixels, or their letters flicker. Slow ones must not,
  or they visibly step.
- **Letters that turn in every frame** are ready pictures (`createStamps`). As text they stall the graphics card.
- **Height** is set in `scene.css`, so the page does not move when the scene arrives.

## While it searches

`App.tsx` holds one value for the search: new, searching, answered or failed.

- **The form folds into a road** (`EndlessRoad.tsx`), straight and without an end, that runs past under a small truck. It
  claims no progress, because we do not know any. The form is only hidden, so an error brings it back with every answer.
- **The answer waits for the fold to end**, at most half a second, so that a quick one does not flash.
- **A second search** clears the old answer and its routes. The map itself stays.
- **View transitions** (`transition.css`) move the card, the scene and the name. The form, the road and the
  trip summary share the name `trip`, so they are one thing that changes its shape.
- **The lettering leaves the trailer.** A wordmark lies hidden behind the truck, exactly where the name is drawn.
  It shares the name `name` with the heading of the results page, so the browser glides one into the other.

## The results page

The list of routes is a race. Every route is a straight road with a truck, and all roads share one scale of
time with the slider below them. So the trucks always stand in one column above the slider's handle, and a
faster route is a shorter road. The map shows only the truck of the recommended
route, on its real road at the same moment, whichever route is chosen.

### The clock (`playClock.ts`)

- **One clock** tells the hour of the trip to the lanes, the slider and the map. It works outside React, because
  it changes in every frame. Canvases paint straight from it. React follows only texts (`useClock.ts`).
- **It plays once by itself** when the map is ready, in 13 seconds for any trip. It does not when the driver was
  faster, no route is safe, or the driver asked their device for less motion.
- **Without motion,** playing moves on by whole hours, and rain, snow and wind stand still.
- **While it plays, the words move in steps** of 5, 15, 30 or 60 minutes, so that they can be read
  (`readableTime.ts`). The arrow keys use the same steps.
- **When no route is safe,** the trucks stay parked and playing moves only the weather.

### The lanes (`frontend/src/race`)

| File | Job |
|---|---|
| `Race.tsx` | Puts the lanes, the slider, the play button and the table of weather checks together |
| `Lane.tsx`, `lanePainter.ts`, `laneWeather.ts` | One route: its words, its road with the truck, and the weather above it |
| `timeTrack.ts` | Where each hour lies on the roads and on the slider |
| `TimeSlider.tsx`, `PlayControl.tsx` | The time, by hand or by itself |
| `raceWords.ts`, `readableTime.ts` | What the lanes and the clock say at each moment |
| `CheckpointTable.tsx` | Every weather check on the chosen route, in text |

- **What a lane says:** at rest the risk of the whole route, on the way the weather at the truck, and after the
  arrival who came first and how much later the others were. It counts whole minutes, like the durations on the
  page, so two routes with the same duration are tied.
- **The slider** gives most of its width to the drive. The hours from the last arrival to hour 48 share the
  dotted part at the end. A drive of over 48 hours has no tail, and the clock says when the weather on the map ends.
- **Lanes are radio buttons.** The name of each holds everything that stays true about its route. The canvases
  are hidden from screen readers, and only the arrival of all trucks is announced.
- **On a phone** the play button lies on the map, so that everything down to the slider fits on the first screen.

### The trucks (`frontend/src/truck`)

`truckPainter.ts` draws the same small truck on the map and in the lanes. The weather around it is that of its
place and hour (`truckWeather.ts`): it leans in the wind, and snow stays on its roof for a while.
`gusts.ts`, `fallingWeather.ts` and `weatherMarks.ts` draw wind, rain and snow.

## The map (`frontend/src/map`)

The **roads** show the risk when each truck gets there and never change with the time. The **glow** around them
shows the risk at the time of the clock. It shows only while the trip plays or the driver has picked a time: before
the start and once all have arrived, the roads speak alone. The legend names the colors and says which time each of the two shows.
Beside the chosen road, a word such as "Snow" says what makes it risky when the truck gets there.

| File | Job |
|---|---|
| `TripMap.tsx`, `useMap.ts` | The map, and what it shows for a trip and a chosen route |
| `liveTrip.ts`, `overlay.ts` | Everything that follows the clock, on a canvas over the map |
| `arrivalRings.ts` | The ring that opens when the truck arrives |
| `calmStyle.ts` | Keeps only water, borders, cities and faint main roads of the base map |
| `drive.ts` | Where a truck is at each hour, and which checkpoint speaks for each mile |
| `road.ts`, `geometry.ts` | Places and miles along the drawn line |
| `tripLayers.ts`, `roadLayers.ts`, `labelLayers.ts`, `tripGeoJson.ts`, `roundImage.ts` | The layers and their data |
| `labels.ts`, `boxes.ts`, `placeLabels.ts` | Free places for the names of the two cities and the causes of risk |
| `glow.ts`, `glowLayer.ts` | The glow along the roads |
| `MapLegend.tsx` | What the colors, the road and the glow mean |
| `usePointedCheckpoint.ts`, `CheckpointPopup.tsx` | The weather at the road under the pointer |

- **Colors** are in `risk.ts` only. Width, and dashes for No Travel, repeat what the color says.
- **Checkpoints** are small dots on the chosen road. From afar only every second, fourth or eighth one shows, and so
  on, so that they never run together. A tap anywhere on the road still finds the nearest one.
- **Stretches** end halfway between checkpoints, as in the miles by risk, so the map and the lanes agree.
- **Road and glow agree at the truck:** both use the hour of the forecast that begins or runs then, and
  the same stretches. So the glow changes once an hour and only ever has the colors of the legend.
- **The glow stays narrow** at every zoom, so that it never looks like a weather map. It is made of solid lines on
  top of each other, because clear ones would add up where roads meet.
- **Causes of risk:** at most five, the worst first. One without a free place is left out.
- **On a phone** the legend is a slim strip under the map, because the map has no room for it.
- **Miles on the line:** the server thins the line, which shortens winding parts more than straight ones
  (up to 7 miles off on a coast-to-coast trip). So miles are pinned to the checkpoints.
- **Only the truck of the recommended route drives here,** so that the map agrees with the answer. The lanes show
  the others.
- **Labels** are placed by our own code after each zoom, because the map library does not know the truck.

## API

`GET /api/places?q=denver` returns `{"places": [{"name", "lat", "lon"}]}`. The host keeps an answer for a day, so
a repeated search is faster and does not count against the TomTom limit.

`POST /api/trips`

    {"origin": {"name", "lat", "lon"}, "destination": {"name", "lat", "lon"},
     "departure": "2026-12-28T14:00:00Z", "load_lb": 30000, "spacing_miles": 25}

returns

    {"can_travel": true,
     "reason": "It is the fastest, and also the safest.",
     "routes": [{
        "badges": ["Safest", "Fastest"],
        "distance_miles", "duration_seconds", "arrival",
        "worst_risk",
        "miles_by_risk": [low, moderate, high, severe, no_travel],
        "points": [[lat, lon], ...],
        "checkpoints": [{"lat", "lon", "mile", "eta", "risk", "cause",
                         "wind_mph", "rain_in_hr", "snow_in_hr"}]
     }],
     "heatmap": {"start": "2026-12-28T14:00:00Z", "points": [
        {"lat", "lon", "risks": [49 numbers]}]}}

Routes come best first. Risk is a number: 0 Low, 1 Moderate, 2 High, 3 Severe, 4 No Travel.
A checkpoint's cause is "wind", "rain", "snow" or null.
Times are ISO 8601 in UTC. `load_lb` is above 0 and at most 100,000. `spacing_miles` is 5, 10, 25 or 50.

When a search fails, the reply is `{"error": "A sentence the driver can act on."}` with one of these:

| Status | Meaning |
|---|---|
| 400 | An answer is missing or not possible, or the trip runs past the forecast |
| 422 | No truck route connects the two places |
| 500 | A mistake on our side. The server's log has the details |
| 502 | TomTom or Open-Meteo had a problem |
| 503 | TomTom is busy, or its key is missing or refused |
| 504 | TomTom did not answer in 30 seconds |

## Rules for code

- Small modules with one job. Clear names. Comments only say why.
- Every feature has tests, and they pass before the next one starts.
- A commit has at most 300 changed lines, not counting lockfiles.
