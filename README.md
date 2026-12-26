# Leeward

Helps a truck driver pick the safest route, based on weather, load weight and travel time.

## Use it

1. **Answer four questions:** where from, where to, when you are leaving, and how heavy your load is.
   Pick each place from the list that appears as you type. You can also choose to check the weather
   every 5, 10, 25 or 50 miles.
2. **Press "Find safest route".** The answer names the route to take and why it won. If every route is too
   dangerous, it says not to drive.
3. **Watch the trucks.** Each route in the list has a truck, and all leave at the same time. You see which one
   arrives first and what weather each one drives through. A shorter road in the list is a faster route. The map
   shows the truck on the route to take. The colors show the weather risk, and the legend on the map names them.
4. **Choose a route** in the list or on the map to highlight its road. Point at it or tap it for the time,
   wind, rain and snow. "Weather every 25 miles" lists the same as text.
5. **Move the slider** to stop the trucks at any time, or press play to go on. The road on the map shows
   the weather when you get there. The soft glow around it shows the weather at the time on the slider, up to
   48 hours after you leave. It goes away when the trip has played to its end.
6. **Press "Edit"** next to your trip to change an answer and search again.

## How it picks a route

Each route gets a weather check every 5, 10, 25 or 50 miles, using the forecast for the hour the truck gets
there. The worst of wind, rain and snow sets the risk: Low, Moderate, High, Severe or No Travel. Strong
wind counts for more with a heavy load.

The best route has the fewest No Travel miles, then the fewest Severe miles, the fewest High miles, the
lowest average risk and the shortest drive. Each rule only matters when the ones before it tie.
[docs/design.md](docs/design.md) has the details and the reasons.

## Good to know

- Arrival times are for driving only. They do not include rest stops.
- Wind is the steady wind, not gusts, which can be much stronger.
- On trips from coast to coast, weather checks within about 20 miles of each other can share a forecast.
  This keeps the app within the free limit of the weather service.
- Some trips have fewer than three sensible routes, so the app shows one or two.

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

[Render](https://render.com) runs the whole app as one free web service, described in `render.yaml`.

1. Sign in to Render with GitHub and give it access to this repository.
2. Choose **New > Blueprint** and connect the repository.
3. Paste your TomTom key when asked, then choose **Deploy Blueprint**.

Render makes the secret key itself and deploys again after each push to `main`.
A free app sleeps after 15 quiet minutes, so the next visit takes about a minute to open.
