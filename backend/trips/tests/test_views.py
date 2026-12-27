import json
from datetime import UTC, datetime, timedelta
from unittest.mock import patch

from django.test import SimpleTestCase, override_settings

from trips.types import Place, Point, TripError

NOW = datetime(2026, 12, 28, 14, 0, tzinfo=UTC)
TRIP = {
    "origin": {"name": "Denver, CO", "lat": 39.7, "lon": -105},
    "destination": {"name": "Omaha, NE", "lat": 41.3, "lon": -95.9},
    "departure": "2026-12-29T08:00:00-06:00",
    "load_lb": 30000,
    "spacing_miles": 25,
}


class ViewTestCase(SimpleTestCase):
    def replace(self, target, **behaviour):
        patcher = patch(f"trips.views.{target}", **behaviour)
        self.addCleanup(patcher.stop)
        return patcher.start()

    def assert_error(self, response, status, message):
        self.assertEqual(response.status_code, status)
        self.assertEqual(response.json(), {"error": message})


class PlacesTests(ViewTestCase):
    def setUp(self):
        self.search = self.replace(
            "search_places", return_value=[Place("Denver, CO", Point(39.7, -104.9))]
        )

    def test_returns_places(self):
        response = self.client.get("/api/places", {"q": " denver "})
        self.assertEqual(
            response.json(), {"places": [{"name": "Denver, CO", "lat": 39.7, "lon": -104.9}]}
        )
        self.search.assert_called_once_with("denver")
        self.assertIn("s-maxage", response.headers["Cache-Control"])

    def test_blank_query_does_not_search(self):
        for url in ("/api/places", "/api/places?q=", "/api/places?q=%20%20"):
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).json(), {"places": []})
        self.search.assert_not_called()

    def test_long_query_is_refused(self):
        self.assertEqual(self.client.get("/api/places", {"q": "a" * 200}).status_code, 200)
        self.search.reset_mock()
        self.assert_error(
            self.client.get("/api/places", {"q": "a" * 201}),
            400, "That place name is too long. Please type a shorter one.",
        )
        self.search.assert_not_called()

    def test_service_failure_keeps_its_status(self):
        self.search.side_effect = TripError("The map service is busy.", 503)
        response = self.client.get("/api/places", {"q": "denver"})
        self.assert_error(response, 503, "The map service is busy.")
        self.assertNotIn("Cache-Control", response.headers)


class TripsTests(ViewTestCase):
    def setUp(self):
        self.plan_trip = self.replace("plan_trip", return_value={"can_travel": True})
        self.replace("timezone.now", return_value=NOW)

    def post(self, body):
        return self.client.post("/api/trips", body, content_type="application/json")

    def assert_accepted(self, **changes):
        with self.subTest(**changes):
            self.assertEqual(self.post(TRIP | changes).status_code, 200)

    def assert_refused(self, message, **changes):
        with self.subTest(**changes):
            self.plan_trip.reset_mock()
            self.assert_error(self.post(json.dumps(TRIP | changes)), 400, message)
            self.plan_trip.assert_not_called()

    def test_plans_the_trip(self):
        self.assertEqual(self.post(TRIP).json(), {"can_travel": True})
        self.plan_trip.assert_called_once_with(
            origin=Point(39.7, -105),
            destination=Point(41.3, -95.9),
            departure=datetime(2026, 12, 29, 14, tzinfo=UTC),
            load_lb=30000,
            spacing_miles=25,
        )

    def test_body_must_be_a_json_object(self):
        for body in ("", "{", "[]", "null", b"\xff", "[" * 200_000):
            with self.subTest(body=body[:20]):
                self.assert_error(
                    self.post(body),
                    400, "We could not read your trip. Please reload the page and try again.",
                )

    def test_places_need_real_coordinates(self):
        bad_places = [None, "Denver", {}] + [
            {"lat": 39.7, "lon": -105} | wrong
            for wrong in (
                {"lat": 90.1}, {"lat": -90.1}, {"lon": 180.1}, {"lon": -180.1},
                {"lat": float("nan")}, {"lon": float("inf")}, {"lat": True}, {"lon": "-105"},
            )
        ]
        for place in bad_places:
            self.assert_refused("Please choose a starting place from the list.", origin=place)
            self.assert_refused("Please choose a destination from the list.", destination=place)

    def test_places_must_differ(self):
        self.assert_refused(
            "The starting place and destination are the same. Please change one.",
            destination=TRIP["origin"] | {"name": "Another name"},
        )

    def test_departure_must_be_a_time_with_a_timezone(self):
        for text in (None, 1798466400, "", "tomorrow", "2026-12-29", "2026-12-29T08:00:00"):
            self.assert_refused("Please enter a departure date and time.", departure=text)

    def test_departure_must_be_from_now_to_12_days_ahead(self):
        earliest, latest = NOW - timedelta(minutes=5), NOW + timedelta(days=12)
        second = timedelta(seconds=1)
        self.assert_accepted(departure=earliest.isoformat())
        self.assert_accepted(departure=latest.isoformat())
        too_early = "That departure time has passed. Please choose a later one."
        self.assert_refused(too_early, departure=(earliest - second).isoformat())
        self.assert_refused(too_early, departure="0001-01-01T00:00:00+14:00")
        too_late = "Please choose a departure within the next 12 days."
        self.assert_refused(too_late, departure=(latest + second).isoformat())
        self.assert_refused(too_late, departure="9999-12-31T23:59:59-14:00")

    def test_load_must_be_above_0_and_at_most_100000(self):
        self.assert_accepted(load_lb=0.5)
        self.assert_accepted(load_lb=100_000)
        for load_lb in (None, 0, -1, 100_001, 10**400, float("nan"), True, "30000"):
            self.assert_refused("Please enter a load weight from 1 to 100,000 lb.", load_lb=load_lb)

    def test_spacing_must_be_5_10_25_or_50(self):
        for spacing_miles in (5, 10, 25, 50):
            self.assert_accepted(spacing_miles=spacing_miles)
        for spacing_miles in (None, 0, 20, True, "25", [25]):
            self.assert_refused(
                "Please choose a checkpoint every 5, 10, 25 or 50 miles.", spacing_miles=spacing_miles
            )

    def test_service_failure_keeps_its_status(self):
        self.plan_trip.side_effect = TripError("No truck route.", 422)
        self.assert_error(self.post(TRIP), 422, "No truck route.")

    @override_settings(DEBUG=False)
    def test_unexpected_error_hides_its_details(self):
        self.plan_trip.side_effect = RuntimeError("secret")
        self.client.raise_request_exception = False
        with self.assertLogs("django.request", "ERROR"):
            response = self.post(TRIP)
        self.assert_error(response, 500, "Something went wrong on our side. Please try again.")

    def test_large_reply_is_compressed(self):
        self.plan_trip.return_value = {"points": [0] * 1000}
        response = self.client.post(
            "/api/trips", TRIP, content_type="application/json", headers={"accept-encoding": "gzip"}
        )
        self.assertEqual(response.headers["Content-Encoding"], "gzip")
