"""Place search and truck routes from TomTom."""

from urllib.parse import quote

import requests
from django.conf import settings

from trips.types import Place, Point, Progress, Route, TripError

BASE_URL = "https://api.tomtom.com"
TIMEOUT_SECONDS = 30  # a coast-to-coast trip takes about 8
MAX_SUGGESTIONS = 5

EMPTY_TRUCK_LB = 35_000
KG_PER_LB = 0.45359237
METERS_PER_MILE = 1609.344

UNREACHABLE_CODES = ("NO_ROUTE_FOUND", "MAP_MATCHING_FAILURE")


def search_places(query):
    return _fetch(
        f"/search/2/search/{quote(query, safe='')}.json",
        {"limit": MAX_SUGGESTIONS, "typeahead": "true", "countrySet": "US,CA,MX"},
        lambda body: [_place(result) for result in body["results"]],
    )


def fetch_routes(origin, destination, departure, load_lb):
    return _fetch(
        f"/routing/1/calculateRoute/{origin.lat},{origin.lon}:{destination.lat},{destination.lon}/json",
        {
            "travelMode": "truck",
            "vehicleCommercial": "true",
            "vehicleWeight": round((load_lb + EMPTY_TRUCK_LB) * KG_PER_LB),
            "departAt": departure.isoformat(timespec="seconds"),
            "traffic": "true",
            "maxAlternatives": 2,
            "extendedRouteRepresentation": ["distance", "travelTime"],
        },
        lambda body: [_route(route) for route in body["routes"]],
    )


def _fetch(path, params, parse):
    if not settings.TOMTOM_API_KEY:
        raise TripError("The map service is not set up. Add TOMTOM_API_KEY to the .env file.", 503)
    try:
        response = requests.get(
            BASE_URL + path, params={"key": settings.TOMTOM_API_KEY, **params}, timeout=TIMEOUT_SECONDS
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
        return TripError("No truck route connects these two places. Please check both addresses.", 422)
    return TripError("The map service had a problem. Please try again in a minute.")


def _place(result):
    address = result["address"]["freeformAddress"]
    business = result.get("poi", {}).get("name")
    return Place(
        name=f"{business}, {address}" if business else address,
        point=Point(result["position"]["lat"], result["position"]["lon"]),
    )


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
