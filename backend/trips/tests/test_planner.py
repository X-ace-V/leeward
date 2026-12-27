import json
from dataclasses import replace
from datetime import UTC, datetime, timedelta, timezone
from unittest.mock import patch

from django.test import SimpleTestCase

from trips.planner import plan_trip
from trips.types import Point, Progress, Route, Weather

DEPARTURE = datetime(2026, 12, 28, 14, 20, tzinfo=UTC)
FIRST_HOUR = datetime(2026, 12, 28, 15, tzinfo=UTC)
HOUR = timedelta(hours=1)
ORIGIN = Point(40.0, -100.0)
CALM = Weather(5.0, 0.0, 0.0)


def straight_route(lat, miles=100, hours=2):
    """A straight road at a steady speed from the shared origin."""
    return Route(
        points=[ORIGIN, Point(lat, -99.0)],
        progress=[Progress(0, 0, 0), Progress(1, miles, hours * 3600)],
        distance_miles=miles,
        duration_seconds=hours * 3600,
    )


NORTH = straight_route(41.0)
SOUTH = straight_route(39.0, hours=3)


class PlanTripTests(SimpleTestCase):
    def setUp(self):
        self.weather_at = lambda point, hour: CALM
        self.fetch_routes = self.replace("fetch_routes", return_value=[NORTH, SOUTH])
        self.fetch_forecasts = self.replace("fetch_forecasts", side_effect=self.forecasts)

    def replace(self, name, **behaviour):
        patcher = patch(f"trips.planner.{name}", **behaviour)
        self.addCleanup(patcher.stop)
        return patcher.start()

    def forecasts(self, points, start, end):
        hours = [start + i * HOUR for i in range(-((start - end) // HOUR) + 1)]
        return {point: {hour: self.weather_at(point, hour) for hour in hours} for point in points}

    def plan(self, departure=DEPARTURE, load_lb=20_000, spacing_miles=50):
        return plan_trip(ORIGIN, Point(41.0, -99.0), departure, load_lb, spacing_miles)

    def blow(self, mph, where=lambda point, hour: True):
        self.weather_at = lambda point, hour: Weather(mph, 0.0, 0.0) if where(point, hour) else CALM

    def test_reply_has_the_shape_in_the_design(self):
        self.fetch_routes.return_value = [NORTH]
        self.weather_at = lambda point, hour: Weather(26.04, 0.1 + 0.2, 0.0)
        trip = json.loads(json.dumps(self.plan()))
        weather = {"risk": 2, "cause": "rain", "wind_mph": 26.0, "rain_in_hr": 0.3, "snow_in_hr": 0.0}
        self.assertEqual(trip, {
            "can_travel": True,
            "reason": "It is the only truck route we found.",
            "routes": [{
                "badges": [],
                "distance_miles": 100,
                "duration_seconds": 7200,
                "arrival": "2026-12-28T16:20:00Z",
                "worst_risk": 2,
                "miles_by_risk": [0, 0, 100, 0, 0],
                "points": [[40.0, -100.0], [41.0, -99.0]],
                "checkpoints": [
                    {"lat": 40.0, "lon": -100.0, "mile": 0, "eta": "2026-12-28T14:20:00Z", **weather},
                    {"lat": 40.5, "lon": -99.5, "mile": 50, "eta": "2026-12-28T15:20:00Z", **weather},
                    {"lat": 41.0, "lon": -99.0, "mile": 100, "eta": "2026-12-28T16:20:00Z", **weather},
                ],
            }],
            "heatmap": {"start": "2026-12-28T15:00:00Z", "points": trip["heatmap"]["points"]},
        })
        self.assertCountEqual(trip["heatmap"]["points"], [
            {"lat": lat, "lon": lon, "risks": [2] * 49}
            for lat, lon in [(40.0, -100.0), (40.5, -99.5), (41.0, -99.0)]
        ])

    def test_miles_by_risk_are_not_rounded(self):
        self.fetch_routes.return_value = [straight_route(41.0, miles=60.25)]
        self.blow(30, where=lambda point, hour: point.lat == 41)
        route = self.plan()["routes"][0]
        self.assertSequenceEqual(route["miles_by_risk"], (55.125, 5.125, 0, 0, 0))

    def test_safest_route_comes_first_even_when_slower(self):
        self.blow(46, where=lambda point, hour: point.lat > 40)
        trip = self.plan()
        self.assertEqual([r["duration_seconds"] for r in trip["routes"]], [3 * 3600, 2 * 3600])
        self.assertEqual([r["worst_risk"] for r in trip["routes"]], [0, 3])
        self.assertEqual([r["badges"] for r in trip["routes"]], [["Safest"], ["Fastest"]])
        self.assertEqual(
            trip["reason"], "It takes 1 h longer than Route 2, but avoids 75 miles of Severe risk in wind."
        )
        self.assertEqual(trip["routes"][1]["checkpoints"][-1]["wind_mph"], 46)

    def test_checkpoint_uses_the_first_full_hour_at_or_after_its_eta(self):
        self.weather_at = lambda point, hour: Weather(float(hour.hour), 0.0, 0.0)
        for minute, hours in ((20, [15, 16, 17]), (0, [15, 16, 17])):
            with self.subTest(minute=minute):
                route = self.plan(DEPARTURE.replace(minute=minute))["routes"][0]
                self.assertEqual([c["wind_mph"] for c in route["checkpoints"]], hours)

    def test_heavier_load_raises_the_risk(self):
        self.blow(46)
        for load_lb, risk, can_travel in ((30_000, 3, True), (30_001, 4, False)):
            with self.subTest(load_lb=load_lb):
                trip = self.plan(load_lb=load_lb)
                self.assertEqual(trip["can_travel"], can_travel)
                self.assertEqual(trip["routes"][0]["worst_risk"], risk)
                self.assertEqual(trip["heatmap"]["points"][0]["risks"], [risk] * 49)

    def test_can_travel_while_one_route_is_open(self):
        self.blow(60, where=lambda point, hour: point.lat > 40)
        self.assertTrue(self.plan()["can_travel"])

    def test_heatmap_counts_hours_from_the_first_full_hour(self):
        self.blow(30, where=lambda point, hour: hour in (FIRST_HOUR, FIRST_HOUR + 48 * HOUR))
        heatmap = self.plan()["heatmap"]
        self.assertEqual(heatmap["start"], "2026-12-28T15:00:00Z")
        self.assertEqual(heatmap["points"][0]["risks"], [1] + [0] * 47 + [1])

    def test_heatmap_lists_a_shared_place_once(self):
        # Alternatives over the same road put their checkpoints a few yards apart.
        self.fetch_routes.return_value = [NORTH, straight_route(41.00002)]
        places = [(p["lat"], p["lon"]) for p in self.plan()["heatmap"]["points"]]
        self.assertCountEqual(places, [(40.0, -100.0), (40.5, -99.5), (41.0, -99.0)])

    def test_heatmap_keeps_the_worse_of_two_forecasts_at_one_place(self):
        self.fetch_routes.return_value = [NORTH, straight_route(41.00002)]
        for windy_side in (lambda point, hour: point.lat > 41.00001, lambda point, hour: point.lat == 41):
            self.blow(60, where=windy_side)
            risks = {p["lat"]: p["risks"] for p in self.plan()["heatmap"]["points"]}
            self.assertEqual(risks[41.0], [4] * 49)

    def test_weather_covers_the_heatmap_and_the_latest_arrival_for_any_spacing(self):
        for hours, end in ((2, FIRST_HOUR + 48 * HOUR), (60, FIRST_HOUR + 60 * HOUR)):
            self.fetch_routes.return_value = [NORTH, straight_route(39.0, hours=hours)]
            for spacing_miles in (10, 50):
                with self.subTest(hours=hours, spacing_miles=spacing_miles):
                    self.fetch_forecasts.reset_mock()
                    self.plan(spacing_miles=spacing_miles)
                    self.fetch_forecasts.assert_called_once()
                    self.assertEqual(self.fetch_forecasts.call_args.args[1:], (FIRST_HOUR, end))

    def test_weather_reaches_the_last_checkpoint_when_the_service_gives_two_durations(self):
        self.fetch_routes.return_value = [replace(straight_route(41.0, hours=51), duration_seconds=50 * 3600)]
        self.assertTrue(self.plan()["can_travel"])

    def test_departure_in_another_timezone_is_converted_to_utc(self):
        local = DEPARTURE.astimezone(timezone(timedelta(hours=-5, minutes=-30)))
        self.assertEqual(self.plan(local), self.plan())
        self.assertEqual(self.fetch_routes.call_args.args[2].utcoffset(), timedelta(0))
