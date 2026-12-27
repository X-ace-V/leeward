"""Hourly forecasts from Open-Meteo."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, timedelta
from itertools import batched, count, pairwise

import requests
from django.core.cache import cache

from trips.types import Point, TripError, Weather

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
TIMEOUT_SECONDS = 20
LOCATIONS_PER_REQUEST = 100
PARALLEL_REQUESTS = 4
MAX_LOCATIONS = 550  # Open-Meteo allows 600 a minute for free
CACHE_SECONDS = 30 * 60
HOUR = timedelta(hours=1)

UNAVAILABLE = "The weather service is not responding. Please try again in a minute."
BUSY = "The weather service is busy. Choose a wider checkpoint spacing or try again in a minute."
PAST_FORECAST = "This trip runs past the end of the weather forecast. Please leave sooner."
INCOMPLETE = "The weather forecast for this trip is incomplete. Please try again in a few minutes."


def fetch_forecasts(points, start, end):
    """Forecast for each point and full UTC hour from start to end. Each covers the hour before it."""
    hours = _full_hours(start, end)
    cell_of = _group_into_cells(points)
    cells = set(cell_of.values())
    forecasts = _cached_forecasts(cells, hours)
    missing = sorted(cells - forecasts.keys())
    with ThreadPoolExecutor(PARALLEL_REQUESTS) as pool:
        batches = batched(missing, LOCATIONS_PER_REQUEST)
        for fetched in pool.map(lambda batch: _fetch_batch(batch, hours), batches):
            forecasts |= fetched
    return {point: forecasts[cell] for point, cell in cell_of.items()}


def _full_hours(start, end):
    first = start.astimezone(UTC).replace(minute=0, second=0, microsecond=0)
    count = -((first - end) // HOUR)  # rounds up
    return [first + i * HOUR for i in range(count + 1)]


def _group_into_cells(points):
    """The cell of each point, in the finest grid that stays within the free limit."""
    for tenths in count(1):
        cell_of = {point: _cell(point, tenths) for point in points}
        if len(set(cell_of.values())) <= MAX_LOCATIONS:
            return cell_of


def _cell(point, tenths):
    """Centre of the cell whose forecast the point shares. A tenth of a degree is about 7 miles."""
    return Point(round(point.lat * 10 / tenths) * tenths / 10, round(point.lon * 10 / tenths) * tenths / 10)


def _cache_key(cell, hours):
    # The hours are part of the key, so an entry for other hours is never reused.
    return f"weather:{cell.lat}:{cell.lon}:{hours[0]:%Y%m%d%H}:{hours[-1]:%Y%m%d%H}"


def _cached_forecasts(cells, hours):
    keys = {cell: _cache_key(cell, hours) for cell in cells}
    found = cache.get_many(keys.values())
    return {cell: found[key] for cell, key in keys.items() if key in found}


def _fetch_batch(cells, hours):
    locations = _request_locations(cells, hours)
    if len(locations) != len(cells):
        raise TripError(INCOMPLETE)
    forecasts = {
        cell: _parse_forecast(location, hours)
        for cell, location in zip(cells, locations)
    }
    # Cached per batch, so a retry after a later batch fails only fetches what is missing.
    cache.set_many({_cache_key(cell, hours): f for cell, f in forecasts.items()}, CACHE_SECONDS)
    return forecasts


def _request_locations(cells, hours):
    params = {
        "latitude": ",".join(str(cell.lat) for cell in cells),
        "longitude": ",".join(str(cell.lon) for cell in cells),
        "hourly": "wind_speed_10m,rain,showers,snowfall",
        "wind_speed_unit": "mph",
        "precipitation_unit": "inch",
        "timeformat": "unixtime",
        "start_hour": f"{hours[0] - HOUR:%Y-%m-%dT%H:%M}",  # for the wind as the first hour begins
        "end_hour": f"{hours[-1]:%Y-%m-%dT%H:%M}",
    }
    try:
        response = requests.get(FORECAST_URL, params=params, timeout=TIMEOUT_SECONDS)
        if response.status_code == 429:
            raise TripError(BUSY)
        if response.status_code == 400:  # hours past the forecast are the only bad request we can send
            raise TripError(PAST_FORECAST, 400)
        response.raise_for_status()
        body = response.json()
    except requests.RequestException as error:
        raise TripError(UNAVAILABLE) from error
    return body if isinstance(body, list) else [body]  # one location comes back bare


def _parse_forecast(location, hours):
    try:
        hourly = location["hourly"]
        if hourly["time"] != [hour.timestamp() for hour in (hours[0] - HOUR, *hours)]:
            raise ValueError("Forecast hours do not match the request")
        # Rain and snow are sums over the hour, but wind is a reading, so the stronger end counts.
        if not all(wind >= 0 for wind in hourly["wind_speed_10m"]):
            raise ValueError("Invalid wind")
        winds = [max(ends) for ends in pairwise(hourly["wind_speed_10m"])]
        rain, showers, snow = (hourly[name][1:] for name in ("rain", "showers", "snowfall"))
        rows = zip(hours, winds, rain, showers, snow, strict=True)
        return {hour: _parse_weather(*values) for hour, *values in rows}
    except (KeyError, TypeError, ValueError) as error:
        raise TripError(INCOMPLETE) from error


def _parse_weather(wind, rain, showers, snow):
    if not all(value >= 0 for value in (wind, rain, showers, snow)):  # a null raises TypeError
        raise ValueError("Invalid weather value")
    # Rounded to Open-Meteo's own precision, or 0.01 + 0.09 falls just short of the 0.10 threshold.
    return Weather(wind_mph=wind, rain_in_hr=round(rain + showers, 3), snow_in_hr=snow)
