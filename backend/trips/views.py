"""The JSON API. All input from the browser is checked here."""

import json
from datetime import datetime, timedelta

from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_GET, require_POST

from trips.planner import plan_trip
from trips.tomtom import search_places
from trips.types import Point, TripError

MAX_QUERY_LENGTH = 200
MAX_LOAD_LB = 100_000
SPACINGS_MILES = (5, 10, 25, 50)
MAX_DAYS_AHEAD = 12
# The host answers a repeated search itself, which is faster and saves the shared TomTom limit.
PLACES_CACHE = "public, max-age=3600, s-maxage=86400"
FORM_FILLING_TIME = timedelta(minutes=5)


@require_GET
def places(request):
    query = request.GET.get("q", "").strip()
    if not query:
        return JsonResponse({"places": []})
    try:
        if len(query) > MAX_QUERY_LENGTH:
            raise _bad_input("That place name is too long. Please type a shorter one.")
        found = search_places(query)
    except TripError as error:
        return _error_reply(error)
    return JsonResponse(
        {"places": [{"name": p.name, "lat": p.point.lat, "lon": p.point.lon} for p in found]},
        headers={"Cache-Control": PLACES_CACHE},
    )


@require_POST
def trips(request):
    try:
        trip = plan_trip(**_read_trip(request.body))
    except TripError as error:
        return _error_reply(error)
    return JsonResponse(trip)


def server_error(request):
    return JsonResponse({"error": "Something went wrong on our side. Please try again."}, status=500)


def _error_reply(error):
    return JsonResponse({"error": str(error)}, status=error.status)


def _bad_input(message):
    return TripError(message, 400)


def _read_trip(body):
    try:
        trip = json.loads(body)
    except (ValueError, RecursionError):  # brackets nested too deep
        trip = None
    if not isinstance(trip, dict):
        raise _bad_input("We could not read your trip. Please reload the page and try again.")

    origin = _read_point(trip.get("origin"), "starting place")
    destination = _read_point(trip.get("destination"), "destination")
    if origin == destination:
        raise _bad_input("The starting place and destination are the same. Please change one.")
    return {
        "origin": origin,
        "destination": destination,
        "departure": _read_departure(trip.get("departure")),
        "load_lb": _read_load(trip.get("load_lb")),
        "spacing_miles": _read_spacing(trip.get("spacing_miles")),
    }


def _read_point(place, label):
    if isinstance(place, dict):
        lat, lon = place.get("lat"), place.get("lon")
        if _is_number(lat) and _is_number(lon) and -90 <= lat <= 90 and -180 <= lon <= 180:
            return Point(lat, lon)
    raise _bad_input(f"Please choose a {label} from the list.")


def _read_departure(text):
    try:
        departure = datetime.fromisoformat(text)
    except (TypeError, ValueError):
        departure = None
    if departure is None or departure.utcoffset() is None:
        raise _bad_input("Please enter a departure date and time.")
    now = timezone.now()
    if departure < now - FORM_FILLING_TIME:
        raise _bad_input("That departure time has passed. Please choose a later one.")
    if departure > now + timedelta(days=MAX_DAYS_AHEAD):
        raise _bad_input(f"Please choose a departure within the next {MAX_DAYS_AHEAD} days.")
    return departure


def _read_load(load_lb):
    if not (_is_number(load_lb) and 0 < load_lb <= MAX_LOAD_LB):
        raise _bad_input(f"Please enter a load weight from 1 to {MAX_LOAD_LB:,} lb.")
    return load_lb


def _read_spacing(miles):
    if miles not in SPACINGS_MILES:
        raise _bad_input("Please choose a checkpoint every 5, 10, 25 or 50 miles.")
    return miles


def _is_number(value):
    """bool is a kind of int in Python. The range checks turn away NaN and infinity."""
    return isinstance(value, int | float) and not isinstance(value, bool)
