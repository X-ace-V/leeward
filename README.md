# Leeward

Helps a truck driver pick the safest route, based on weather, load weight and travel time.

**Try it: https://leeward-psi.vercel.app**

## Use it

1. **Answer four questions:** where from, where to, when you are leaving, and how heavy your load is.
   Pick each place from the list that appears as you type. You can also choose to check the weather
   every 5, 10, 25 or 50 miles.
2. **Press "Find safest route".** The answer names the route to take and why it won. If every route is too
   dangerous, it says not to drive.
3. **Watch the trucks.** Each route in the list has a truck, and all leave at the same time. You see which one
   arrives first and what weather each one drives through. A shorter road in the list is a faster route. The map
   shows the truck on the route to take. The colors show the weather risk, and the legend on the map names them.
4. **Choose a route** in the list or on the map to highlight its road. The dots on it are the weather checks. Point at it or tap it for the time,
   wind, rain and snow. "Weather checks every 25 miles" lists the same as text.
5. **Move the slider** to stop the trucks at any time, or press play to go on. The road on the map shows
   the weather when you get there. The soft glow around it shows the weather at the time on the slider, up to
   48 hours after you leave. It goes away when the trip has played to its end.
6. **Press "Edit"** next to your trip to change an answer and search again.

## How it picks a route

Each route gets a weather check every 5, 10, 25 or 50 miles, using the forecast for the hour the truck gets
there. The worst of wind, rain and snow sets the risk: Low, Moderate, High, Severe or No Travel. Strong
wind counts for more with a heavy load. The [risk levels](docs/design.md#risk-levels) list the exact numbers.

The best route has the fewest No Travel miles, then the fewest Severe miles, the fewest High miles, the
lowest average risk and the shortest drive. Each rule only matters when the ones before it tie.
[docs/design.md](docs/design.md) has the details and the reasons.

## Good to know

- Arrival times are for driving only. They do not include rest stops.
- Wind is the steady wind, not gusts, which can be much stronger.
- On trips from coast to coast, weather checks within about 20 miles of each other can share a forecast.
  This keeps one trip within the free limit of the weather service.
- All visitors share the free limits of TomTom and Open-Meteo. If many people search at once, the app asks you
  to try again in a minute.
- Some trips have fewer than three sensible routes, so the app shows one or two.

## How long an answer takes

About 7 seconds on average. It depends on the length of the trip:

| Trip, by road | Average | Slowest |
|---|---|---|
| Up to 700 miles | 4 seconds | 6 seconds |
| 700 to 1,300 miles | 5 seconds | 7 seconds |
| Coast to coast | 10 seconds | 12 seconds |

Measured on the live site on December 26, 2026, with 20 searches over 10 trips and a weather check every 25 miles.

Nearly all of this time is spent waiting for TomTom, a third-party service that works out the truck routes. So an
answer **can take longer when that service is slow or busy**. The page tells you when it takes more than 8 seconds. If
TomTom does not answer a request in 30 seconds, the page asks you to try again. After 90 seconds it stops waiting in
any case.

## How it is built

The page is React and TypeScript (`frontend`), and the server is Django (`backend`). There is no database. Places
and truck routes come from [TomTom](https://developer.tomtom.com), weather from [Open-Meteo](https://open-meteo.com)
and the map from [OpenFreeMap](https://openfreemap.org). [docs/design.md](docs/design.md) describes every part, the
decisions behind it and the API.

## Setup

You need [uv](https://docs.astral.sh/uv/), which also installs Python, and [Node.js](https://nodejs.org)
24.15 or newer (22.22.2 or newer in version 22 also works).

1. Get a free TomTom key at https://developer.tomtom.com (no card needed).
2. Copy `.env.example` to `.env` and fill it in.

| Setting | What it is |
|---|---|
| `TOMTOM_API_KEY` | Your TomTom key, used for places and routes |
| `DJANGO_SECRET_KEY` | Any long random string |
| `DJANGO_DEBUG` | `true` on your own computer, `false` when hosted |

## Run

Use two terminals, each starting in the project folder:

    cd backend && uv run manage.py runserver 8010
    cd frontend && npm install && npm run dev

Open the address that the second command prints.

## Tests

    cd backend && uv run manage.py test
    cd frontend && npm test

## Host it for free

[Vercel](https://vercel.com) serves the page and runs the backend under `/api`, as described in `vercel.json`.

1. Sign in to Vercel with GitHub, choose **Add New > Project** and import this repository.
2. Add `TOMTOM_API_KEY` and `DJANGO_SECRET_KEY` as environment variables. Leave out `DJANGO_DEBUG`.
3. Choose **Deploy**.

Vercel deploys again after each push to `main`.
