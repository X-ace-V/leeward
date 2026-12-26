"""Place search and truck routes from TomTom."""

from math import cos, radians
from urllib.parse import quote

import requests
from django.conf import settings

from trips.types import Place, Point, Progress, Route, TripError

BASE_URL = "https://api.tomtom.com"
TIMEOUT_SECONDS = 30
ROUTES_TIMEOUT_SECONDS = 60  # three routes from coast to coast can take over 20
MAX_SUGGESTIONS = 5

EMPTY_TRUCK_LB = 35_000
KG_PER_LB = 0.45359237
METERS_PER_MILE = 1609.344
MILES_PER_DEGREE = 69  # of latitude

ROUTE_OPTIONS = 3
AVOIDED_SHARE = 0.05  # an added route keeps this share of the trip away from the middle of the others
MAX_AVOIDED_MILES = 45  # TomTom allows areas about 99 miles wide
MAX_EXTRA_ROUTE_TIME = 2  # times the first route's; mountain passes can need well over 1.5

UNREACHABLE_CODES = ("NO_ROUTE_FOUND", "MAP_MATCHING_FAILURE")
NO_ROUTE = "No truck route connects these two places. Please check both addresses."


def search_places(query):
    return _fetch(
        f"/search/2/search/{quote(query, safe='')}.json",
        {"limit": MAX_SUGGESTIONS, "typeahead": "true", "countrySet": "US,CA,MX"},
        lambda body: [_place(result) for result in body["results"]],
    )


def fetch_routes(origin, destination, departure, load_lb):
    """TomTom's own routes, topped up to ROUTE_OPTIONS when it finds fewer."""
    path = f"/routing/1/calculateRoute/{origin.lat},{origin.lon}:{destination.lat},{destination.lon}/json"
    params = {
        "travelMode": "truck",
        "vehicleCommercial": "true",
        "vehicleWeight": round((load_lb + EMPTY_TRUCK_LB) * KG_PER_LB),
        "departAt": departure.isoformat(timespec="seconds"),
        "traffic": "true",
        "avoid": "borderCrossings",  # a preference, so trips between countries still work
        "maxAlternatives": ROUTE_OPTIONS - 1,
        "extendedRouteRepresentation": ["distance", "travelTime"],
    }
    routes = _fetch(path, params, _routes, timeout=ROUTES_TIMEOUT_SECONDS)
    if not routes:
        raise TripError(NO_ROUTE, 422)
    while len(routes) < ROUTE_OPTIONS:
        another = _find_another_route(path, params, routes)
        if another is None:
            break
        routes.append(another)
    return routes


def _find_another_route(path, params, routes):
    """The fastest route that stays clear of the middle of every route so far, or None."""
    areas = [_area_around_middle(route) for route in routes]
    body = {"avoidAreas": {"rectangles": [_rectangle(area) for area in areas]}}
    try:
        found, *_ = _fetch(path, params | {"maxAlternatives": 0}, _routes, body)
    except (TripError, ValueError):  # ValueError: an empty list of routes
        return None  # an extra route is a bonus, so the routes already found still stand
    too_slow = found.duration_seconds > routes[0].duration_seconds * MAX_EXTRA_ROUTE_TIME
    return None if too_slow or any(_enters(found, area) for area in areas) else found


def _area_around_middle(route):
    """South-west and north-east corners of a square centred on the route's halfway point."""
    halfway = min(route.progress, key=lambda progress: abs(progress.miles - route.distance_miles / 2))
    lat, lon = route.points[halfway.index]
    reach = min(route.distance_miles * AVOIDED_SHARE, MAX_AVOIDED_MILES) / MILES_PER_DEGREE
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


def _fetch(path, params, parse, body=None, timeout=TIMEOUT_SECONDS):
    if not settings.TOMTOM_API_KEY:
        raise TripError("The map service is not set up. Add TOMTOM_API_KEY to the .env file.", 503)
    send = requests.post if body else requests.get
    try:
        response = send(
            BASE_URL + path,
            params={"key": settings.TOMTOM_API_KEY, **params},
            json=body,
            timeout=timeout,
        )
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
    return Route(
        points=[Point(p["latitude"], p["longitude"]) for leg in route["legs"] for p in leg["points"]],
        progress=[
            Progress(p["pointIndex"], p["distanceInMeters"] / METERS_PER_MILE, p["travelTimeInSeconds"])
            for p in route["progress"]
        ],
        distance_miles=route["summary"]["lengthInMeters"] / METERS_PER_MILE,
        duration_seconds=route["summary"]["travelTimeInSeconds"],
    )
