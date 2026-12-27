"""Place search and truck routes from TomTom."""

import time
from concurrent.futures import ThreadPoolExecutor
from math import cos, hypot, radians
from urllib.parse import quote

import requests
from django.conf import settings

from trips.types import Place, Point, Progress, Route, TripError

BASE_URL = "https://api.tomtom.com"
TIMEOUT_SECONDS = 30
BUSY_PAUSE_SECONDS = 1  # the free plan allows about 5 requests a second
MAX_SUGGESTIONS = 5

EMPTY_TRUCK_LB = 35_000
KG_PER_LB = 0.45359237
METERS_PER_MILE = 1609.344
MILES_PER_DEGREE = 69  # of latitude

ROUTE_OPTIONS = 3
LONG_TRIP_MILES = 1200  # in a straight line; from here on three routes in one request are slower
VIA_RADIUS_METERS = 3000  # wide enough that a truck never turns back to touch an exact point
SAME_ROAD_SHARE = 0.01  # two routes are one if the middles are closer than this share of the trip
AVOIDED_SHARE = 0.05  # an added route keeps this share of the trip away from the middle of the others
MAX_AVOIDED_MILES = 45  # TomTom allows areas about 99 miles wide
MAX_EXTRA_ROUTE_TIME = 2  # times the first route's; mountain passes can need well over 1.5

UNREACHABLE_CODES = ("NO_ROUTE_FOUND", "MAP_MATCHING_FAILURE")
NO_ROUTE = "No truck route connects these two places. Please check both addresses."


def search_places(query):
    return _fetch(
        f"/search/2/search/{quote(query, safe='')}.json",
        {"limit": MAX_SUGGESTIONS, "typeahead": "true", "countrySet": "US,CA,MX"},
        lambda body: [_place(result) for result in body["results"] if "freeformAddress" in result["address"]],
    )


def fetch_routes(origin, destination, departure, load_lb):
    """The fastest truck route, then others on different roads, up to ROUTE_OPTIONS."""
    params = {
        "travelMode": "truck",
        "vehicleCommercial": "true",
        "vehicleWeight": round((load_lb + EMPTY_TRUCK_LB) * KG_PER_LB),
        "departAt": departure.isoformat(timespec="seconds"),
        "traffic": "true",
        "avoid": "borderCrossings",  # a preference, so trips between countries still work
        "extendedRouteRepresentation": ["distance", "travelTime"],
    }
    path = _route_path(origin, destination)
    if _miles_apart(origin, destination) < LONG_TRIP_MILES:
        routes = _fetch(path, params | {"maxAlternatives": ROUTE_OPTIONS - 1}, _routes)
    else:
        routes = _fetch_long_routes(origin, destination, params)
    if not routes:
        raise TripError(NO_ROUTE, 422)
    while len(routes) < ROUTE_OPTIONS:
        another = _find_another_route(path, params, routes)
        if another is None:
            break
        routes.append(another)
    return routes


def _fetch_long_routes(origin, destination, params):
    """The fastest truck route, and a truck route along each other way that a car could take.

    TomTom can need over 20 seconds for three truck routes from coast to coast, but only 5 for three
    car routes. So those show which ways exist, and all truck routes are asked for at the same time.
    """
    path = _route_path(origin, destination)
    with ThreadPoolExecutor(ROUTE_OPTIONS + 1) as pool:
        fastest = pool.submit(_fetch, path, params, _routes)
        ways = [_route_path(origin, _circle(middle), destination) for middle in _find_ways(path)]
        others = [route for found in pool.map(lambda way: _extra_routes(way, params), ways) for route in found]
    try:
        found = fastest.result() + others
    except TripError:
        if not others:
            raise
        found = others
    routes = []
    for route in sorted(found, key=lambda route: route.duration_seconds):
        if not routes or _is_useful(route, routes, SAME_ROAD_SHARE):
            routes.append(route)
    return routes[:ROUTE_OPTIONS]


def _find_ways(path):
    """The middle of each way a car could take."""
    params = {
        "travelMode": "car",
        "avoid": "borderCrossings",
        "maxAlternatives": ROUTE_OPTIONS - 1,
        "extendedRouteRepresentation": ["distance", "travelTime"],
    }
    return [_middle(route) for route in _extra_routes(path, params)]


def _find_another_route(path, params, routes):
    """The fastest route that stays clear of the middle of every route so far, or None."""
    areas = [_area_around_middle(route, AVOIDED_SHARE) for route in routes]
    found = _extra_routes(path, params, {"avoidAreas": {"rectangles": [_rectangle(area) for area in areas]}})
    return found[0] if found and _is_useful(found[0], routes, AVOIDED_SHARE) else None


def _extra_routes(path, params, body=None):
    """No routes if this fails, because extra routes are a bonus and the fastest one still stands."""
    try:
        return _fetch(path, params, _routes, body)
    except TripError:
        return []


def _is_useful(route, routes, share):
    """Whether it takes other roads than the routes so far, without a huge detour."""
    if route.duration_seconds > routes[0].duration_seconds * MAX_EXTRA_ROUTE_TIME:
        return False
    return not any(_enters(route, _area_around_middle(other, share)) for other in routes)


def _route_path(*stops):
    places = ":".join(stop if isinstance(stop, str) else f"{stop.lat},{stop.lon}" for stop in stops)
    return f"/routing/1/calculateRoute/{places}/json"


def _miles_apart(a, b):
    """In a straight line, close enough to tell a long trip from a short one."""
    east = (a.lon - b.lon) * cos(radians((a.lat + b.lat) / 2))
    return hypot(a.lat - b.lat, east) * MILES_PER_DEGREE


def _circle(point):
    return f"circle({point.lat},{point.lon},{VIA_RADIUS_METERS})"


def _middle(route):
    halfway = min(route.progress, key=lambda progress: abs(progress.miles - route.distance_miles / 2))
    return route.points[halfway.index]


def _area_around_middle(route, share):
    """South-west and north-east corners of a square that reaches this share of the trip each way."""
    lat, lon = _middle(route)
    reach = min(route.distance_miles * share, MAX_AVOIDED_MILES) / MILES_PER_DEGREE
    lon_reach = reach / cos(radians(lat))
    return Point(lat - reach, lon - lon_reach), Point(lat + reach, lon + lon_reach)


def _rectangle(area):
    south_west, north_east = area
    return {
        "southWestCorner": {"latitude": south_west.lat, "longitude": south_west.lon},
        "northEastCorner": {"latitude": north_east.lat, "longitude": north_east.lon},
    }


def _enters(route, area):
    south_west, north_east = area
    return any(
        south_west.lat < lat < north_east.lat and south_west.lon < lon < north_east.lon
        for lat, lon in route.points
    )


def _fetch(path, params, parse, body=None):
    if not settings.TOMTOM_API_KEY:
        raise TripError("The map service is not set up. Add TOMTOM_API_KEY to the .env file.", 503)
    send = requests.post if body else requests.get
    request = {"params": {"key": settings.TOMTOM_API_KEY, **params}, "json": body, "timeout": TIMEOUT_SECONDS}
    try:
        response = send(BASE_URL + path, **request)
        if response.status_code == 429:
            time.sleep(BUSY_PAUSE_SECONDS)
            response = send(BASE_URL + path, **request)
    except requests.RequestException:
        # "from None" because the original message contains the URL, and so the API key.
        raise TripError("The map service did not answer. Please try again in a minute.", 504) from None
    if not response.ok:
        raise _failure(response)
    try:
        return parse(response.json())
    except (ValueError, LookupError, TypeError):
        raise TripError("The map service sent an answer we could not read. Please try again.") from None


def _failure(response):
    if response.status_code == 429:
        return TripError("The map service is busy or its free limit is used up. Please try again later.", 503)
    if response.status_code in (401, 403):
        return TripError("The map service refused our key. It may be wrong or over its free limit.", 503)
    if any(code in response.text for code in UNREACHABLE_CODES):
        return TripError(NO_ROUTE, 422)
    return TripError("The map service had a problem. Please try again in a minute.")


def _place(result):
    address = result["address"]["freeformAddress"]
    business = result.get("poi", {}).get("name")
    return Place(
        name=f"{business}, {address}" if business else address,
        point=Point(result["position"]["lat"], result["position"]["lon"]),
    )


def _routes(body):
    return [_route(route) for route in body["routes"]]


def _route(route):
    points = [Point(p["latitude"], p["longitude"]) for leg in route["legs"] for p in leg["points"]]
    ends = [route["progress"][i]["pointIndex"] for i in (0, -1)]
    if ends != [0, len(points) - 1]:
        raise ValueError("The travel times do not cover the whole route")
    return Route(
        points=points,
        progress=[
            Progress(p["pointIndex"], p["distanceInMeters"] / METERS_PER_MILE, p["travelTimeInSeconds"])
            for p in route["progress"]
        ],
        distance_miles=route["summary"]["lengthInMeters"] / METERS_PER_MILE,
        duration_seconds=route["summary"]["travelTimeInSeconds"],
    )
