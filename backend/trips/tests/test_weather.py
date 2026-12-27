from datetime import UTC, datetime, timedelta, timezone
from unittest.mock import Mock, patch

import requests
from django.core.cache import cache
from django.test import SimpleTestCase

from trips.types import Point, TripError, Weather
from trips.weather import BUSY, INCOMPLETE, MAX_LOCATIONS, UNAVAILABLE, fetch_forecasts

START = datetime(2026, 12, 28, 14, tzinfo=UTC)
END = START + timedelta(hours=2)
DENVER = Point(39.74, -104.99)
OMAHA = Point(41.26, -95.93)


def location(hours=4, **changes):
    """From the hour before START, because the wind at that time counts too."""
    return {"hourly": {
        "time": [int(START.timestamp()) + 3600 * i for i in range(-1, hours - 1)],
        "wind_speed_10m": [10.0] * hours,
        "rain": [0.25] * hours,
        "showers": [0.5] * hours,
        "snowfall": [0.0] * hours,
    } | changes}


def reply(body, status=200):
    response = requests.Response()
    response.status_code = status
    response.json = Mock(return_value=body)
    return response


def reply_with_latitude_as_wind(url, params, timeout):
    """One location per requested latitude, so a test can tell which cell it got."""
    body = [location(wind_speed_10m=[float(lat)] * 4) for lat in params["latitude"].split(",")]
    return reply(body if len(body) > 1 else body[0])


class WeatherTests(SimpleTestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        patcher = patch("trips.weather.requests.get", side_effect=reply_with_latitude_as_wind)
        self.get = patcher.start()
        self.addCleanup(patcher.stop)

    def reply_with(self, body, status=200):
        self.get.side_effect = [reply(body, status)]

    def assert_fails(self, message, points=(DENVER,)):
        with self.assertRaises(TripError) as caught:
            fetch_forecasts(points, START, END)
        self.assertEqual(str(caught.exception), message)

    def test_requests_only_the_needed_hours_in_mph_and_inches(self):
        fetch_forecasts([DENVER], START, END)
        params = self.get.call_args.kwargs["params"]
        self.assertEqual(params, params | {
            "latitude": "39.7", "longitude": "-105.0",
            "wind_speed_unit": "mph", "precipitation_unit": "inch", "timeformat": "unixtime",
            "start_hour": "2026-12-28T13:00", "end_hour": "2026-12-28T16:00",
        })

    def test_rounds_outward_to_full_utc_hours(self):
        mountain = timezone(timedelta(hours=-7))
        start = datetime(2026, 12, 28, 7, 40, tzinfo=mountain)
        end = datetime(2026, 12, 28, 8, 1, tzinfo=mountain)
        forecast = fetch_forecasts([DENVER], start, end)[DENVER]
        self.assertEqual(list(forecast), [START, START + timedelta(hours=1), END])

    def test_rain_includes_showers(self):
        self.reply_with(location(snowfall=[0.0, 0.0, 1.5, 0.0]))
        forecast = fetch_forecasts([DENVER], START, END)[DENVER]
        self.assertEqual(forecast[START + timedelta(hours=1)], Weather(10.0, 0.75, 1.5))

    def test_the_stronger_wind_at_either_end_of_the_hour_counts(self):
        self.reply_with(location(wind_speed_10m=[46.0, 44.0, 20.0, 30.0]))
        forecast = fetch_forecasts([DENVER], START, END)[DENVER]
        self.assertEqual([weather.wind_mph for weather in forecast.values()], [46.0, 44.0, 30.0])

    def test_rain_sum_has_no_float_error(self):
        self.reply_with(location(rain=[0.01] * 4, showers=[0.09] * 4))
        forecast = fetch_forecasts([DENVER], START, END)[DENVER]
        self.assertEqual(forecast[START].rain_in_hr, 0.1)

    def test_each_point_gets_its_own_forecast(self):
        forecasts = fetch_forecasts([OMAHA, DENVER], START, END)
        self.assertEqual(forecasts[DENVER][START].wind_mph, 39.7)
        self.assertEqual(forecasts[OMAHA][START].wind_mph, 41.3)

    def test_points_in_one_cell_share_a_forecast(self):
        neighbour = Point(39.71, -105.02)
        forecasts = fetch_forecasts([DENVER, neighbour], START, END)
        self.assertEqual(self.get.call_args.kwargs["params"]["latitude"], "39.7")
        self.assertEqual(set(forecasts), {DENVER, neighbour})

    def test_many_locations_are_split_into_batches(self):
        points = [Point(float(lat), float(lon)) for lat in range(25, 50) for lon in range(-120, -110)]
        forecasts = fetch_forecasts(points, START, END)
        sizes = [len(call.kwargs["params"]["latitude"].split(",")) for call in self.get.call_args_list]
        self.assertCountEqual(sizes, [100, 100, 50])
        for point in points:
            self.assertEqual(forecasts[point][START].wind_mph, point.lat)

    def test_a_very_long_trip_shares_forecasts_to_stay_within_the_free_limit(self):
        points = [Point(35.0, round(-120 + i / 10, 1)) for i in range(MAX_LOCATIONS + 1)]
        forecasts = fetch_forecasts(points, START, END)
        requested = [
            float(lon)
            for call in self.get.call_args_list
            for lon in call.kwargs["params"]["longitude"].split(",")
        ]
        self.assertLessEqual(len(requested), MAX_LOCATIONS)
        self.assertEqual(set(forecasts), set(points))
        for point in points:
            self.assertLessEqual(min(abs(point.lon - lon) for lon in requested), 0.1001)

    def test_repeat_search_only_fetches_new_cells(self):
        first = fetch_forecasts([DENVER], START, END)
        second = fetch_forecasts([DENVER, OMAHA], START, END)
        self.assertEqual(self.get.call_args.kwargs["params"]["latitude"], "41.3")
        self.assertEqual(second[DENVER], first[DENVER])
        fetch_forecasts([DENVER, OMAHA], START, END)
        self.assertEqual(self.get.call_count, 2)

    def test_cache_is_not_used_for_different_hours(self):
        fetch_forecasts([DENVER], START, END)
        self.reply_with(location(hours=5))
        longer = fetch_forecasts([DENVER], START, END + timedelta(hours=1))
        self.assertEqual(len(longer[DENVER]), 4)

    def test_incomplete_weather_is_an_error_and_not_cached(self):
        broken = {
            "null wind": location(wind_speed_10m=[10.0, 10.0, None, 10.0]),
            "negative wind": location(wind_speed_10m=[10.0, -1.0, 10.0, 10.0]),
            "null rain": location(rain=[0.0, None, 0.0, 0.0]),
            "null showers": location(showers=[0.0, 0.0, None, 0.0]),
            "null snow": location(snowfall=[0.0, 0.0, 0.0, None]),
            "not a number": location(rain=[0.0, float("nan"), 0.0, 0.0]),
            "negative": location(rain=[0.0, -1.0, 0.0, 0.0]),
            "short column": location(rain=[0.0, 0.0, 0.0]),
            "missing hour": location(hours=3),
            "shifted hours": location(time=[0, 3600, 7200, 10800]),
            "no hourly data": {},
            "not an object": None,
            "too many locations": [location(), location()],
        }
        for name, body in broken.items():
            with self.subTest(name):
                self.reply_with(body)
                self.assert_fails(INCOMPLETE)

    def test_service_failures_become_plain_messages(self):
        not_json = reply(None)
        not_json.json.side_effect = requests.JSONDecodeError("bad", "", 0)
        failures = [
            (requests.Timeout(), UNAVAILABLE),
            (requests.ConnectionError(), UNAVAILABLE),
            (reply({}, 500), UNAVAILABLE),
            (not_json, UNAVAILABLE),
            (reply({"error": True}, 429), BUSY),
        ]
        for failure, message in failures:
            with self.subTest(failure=failure):
                self.get.side_effect = [failure]
                self.assert_fails(message)

    def test_trip_past_the_forecast_asks_for_an_earlier_departure(self):
        self.reply_with({"error": True}, 400)
        with self.assertRaises(TripError) as caught:
            fetch_forecasts([DENVER], START, END)
        self.assertEqual(caught.exception.status, 400)
        self.assertIn("leave sooner", str(caught.exception))

    def test_retry_keeps_the_batches_that_succeeded(self):
        points = [Point(float(lat), -100.0) for lat in range(25, 50)]
        with patch("trips.weather.LOCATIONS_PER_REQUEST", 20), patch("trips.weather.PARALLEL_REQUESTS", 1):
            self.get.side_effect = [
                reply([location()] * 20),
                reply({"error": True}, 429),
            ]
            self.assert_fails(BUSY, points)
            self.get.side_effect = reply_with_latitude_as_wind
            fetch_forecasts(points, START, END)
        self.assertEqual(len(self.get.call_args.kwargs["params"]["latitude"].split(",")), 5)
