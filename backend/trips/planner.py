"""Joins routes, checkpoints and weather into one trip, best route first."""

from datetime import UTC, timedelta

from trips.answer import badges, can_travel, explain
from trips.checkpoints import place_checkpoints, simplify
from trips.risk import checkpoint_hazard
from trips.scoring import rank, summarise
from trips.tomtom import fetch_routes
from trips.weather import HOUR, fetch_forecasts

HEATMAP_HOURS = 48
MAP_DECIMALS = 5  # about a yard, finer than the map can show
HEATMAP_DECIMALS = 2  # about half a mile, so routes that share a road share its points


def plan_trip(origin, destination, departure, load_lb, spacing_miles):
    """The trip in the shape docs/design.md gives for POST /api/trips."""
    departure = departure.astimezone(UTC)
    routes = fetch_routes(origin, destination, departure, load_lb)
    checkpoints = [place_checkpoints(route, departure, spacing_miles) for route in routes]
    points = {checkpoint.point for on_route in checkpoints for checkpoint in on_route}

    # The hours must not depend on the spacing, or a new spacing could not reuse cached weather.
    first_hour = _hour_ahead(departure)
    last_arrival = max(on_route[-1].eta for on_route in checkpoints)
    last_hour = max(first_hour + HEATMAP_HOURS * HOUR, _hour_ahead(last_arrival))
    forecasts = fetch_forecasts(points, first_hour, last_hour)

    weather = [[_weather_on_arrival(c, forecasts) for c in on_route] for on_route in checkpoints]
    hazards = [[_hazard(w, load_lb) for w in on_route] for on_route in weather]
    scores = [
        summarise(route_hazards, on_route, route.duration_seconds)
        for route_hazards, on_route, route in zip(hazards, checkpoints, routes, strict=True)
    ]
    best_first = rank(scores)
    ranked_scores = [scores[i] for i in best_first]
    return {
        "can_travel": can_travel(ranked_scores),
        "reason": explain(ranked_scores),
        "routes": [
            {
                "badges": route_badges,
                **_describe_route(routes[i], departure, scores[i]),
                "checkpoints": [
                    _describe_checkpoint(*stop)
                    for stop in zip(checkpoints[i], weather[i], hazards[i], strict=True)
                ],
            }
            for i, route_badges in zip(best_first, badges(ranked_scores), strict=True)
        ],
        "heatmap": _heatmap(points, forecasts, first_hour, load_lb),
    }


def _hour_ahead(moment):
    """The end of the hour that begins or runs at the moment. A forecast covers the hour before its time."""
    return moment.replace(minute=0, second=0, microsecond=0) + HOUR


def _arrival(route, departure):
    return departure + timedelta(seconds=route.duration_seconds)


def _weather_on_arrival(checkpoint, forecasts):
    return forecasts[checkpoint.point][_hour_ahead(checkpoint.eta)]


def _hazard(weather, load_lb):
    return checkpoint_hazard(weather.wind_mph, weather.rain_in_hr, weather.snow_in_hr, load_lb)


def _describe_route(route, departure, score):
    return {
        "distance_miles": round(route.distance_miles, 2),
        "duration_seconds": round(score.duration_seconds),
        "arrival": _utc_text(_arrival(route, departure)),
        "worst_risk": score.worst_risk,
        # Not rounded, so the page can round them exactly as the ranking did.
        "miles_by_risk": score.miles_by_risk,
        "points": [_rounded(point, MAP_DECIMALS) for point in simplify(route.points)],
    }


def _describe_checkpoint(checkpoint, weather, hazard):
    lat, lon = _rounded(checkpoint.point, MAP_DECIMALS)
    return {
        "lat": lat,
        "lon": lon,
        "mile": round(checkpoint.mile, 2),
        "eta": _utc_text(checkpoint.eta),
        "risk": hazard.risk,
        "cause": hazard.cause,
        "wind_mph": round(weather.wind_mph, 1),
        "rain_in_hr": round(weather.rain_in_hr, 3),
        "snow_in_hr": round(weather.snow_in_hr, 3),
    }


def _heatmap(points, forecasts, first_hour, load_lb):
    """Risk at each place for every hour from first_hour, whatever the truck's own ETA."""
    hours = [first_hour + i * HOUR for i in range(HEATMAP_HOURS + 1)]
    risks_by_place = {}
    for point in points:
        place = _rounded(point, HEATMAP_DECIMALS)
        risks = [_hazard(forecasts[point][hour], load_lb).risk for hour in hours]
        # Points that round to one place can still have two forecasts. The worse one counts.
        risks_by_place[place] = list(map(max, risks, risks_by_place.get(place, risks)))
    return {
        "start": _utc_text(first_hour),
        "points": [
            {"lat": lat, "lon": lon, "risks": risks}
            for (lat, lon), risks in risks_by_place.items()
        ],
    }


def _rounded(point, decimals):
    return round(point.lat, decimals), round(point.lon, decimals)


def _utc_text(moment):
    return f"{moment:%Y-%m-%dT%H:%M:%SZ}"
