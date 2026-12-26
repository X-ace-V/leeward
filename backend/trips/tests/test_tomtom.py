import json
import traceback
from datetime import UTC, datetime
from unittest.mock import patch

import requests
from django.test import SimpleTestCase, override_settings

from trips.tomtom import fetch_routes, search_places
from trips.types import Place, Point, Progress, TripError

KEY = "secret-key"
DENVER = Point(39.7392, -104.9903)
OMAHA = Point(41.2565, -95.9345)
DEPARTURE = datetime(2026, 12, 28, 14, 0, 0, 123456, tzinfo=UTC)

ROUTE = {
    "summary": {"lengthInMeters": 3218.688, "travelTimeInSeconds": 200},
    "legs": [{"points": [
        {"latitude": 39.7, "longitude": -104.9},
        {"latitude": 39.8, "longitude": -104.8},
        {"latitude": 39.9, "longitude": -104.7},
    ]}],
    "progress": [
        {"pointIndex": 0, "distanceInMeters": 0, "travelTimeInSeconds": 0},
        {"pointIndex": 2, "distanceInMeters": 3218.688, "travelTimeInSeconds": 200},
    ],
}
CITY = {"address": {"freeformAddress": "Denver, CO"}, "position": {"lat": 39.7, "lon": -104.9}}
TRUCK_STOP = {
    "poi": {"name": "Love's Travel Stop"},
    "address": {"freeformAddress": "6930 E Interstate 40, Amarillo, TX 79118"},
    "position": {"lat": 35.2, "lon": -101.8},
}


def reply(body, status=200):
    response = requests.Response()
    response.status_code = status
    response._content = (body if isinstance(body, str) else json.dumps(body)).encode()
    return response


@override_settings(TOMTOM_API_KEY=KEY)
class TomTomTestCase(SimpleTestCase):
    def setUp(self):
        patcher = patch("trips.tomtom.requests.get")
        self.get = patcher.start()
        self.addCleanup(patcher.stop)


class SearchPlacesTests(TomTomTestCase):
    def test_sends_the_quoted_query(self):
        self.get.return_value = reply({"results": []})
        self.assertEqual(search_places("I-40/I-25 exit?"), [])
        url, = self.get.call_args.args
        self.assertEqual(url, "https://api.tomtom.com/search/2/search/I-40%2FI-25%20exit%3F.json")
        self.assertEqual(self.get.call_args.kwargs["params"], {
            "key": KEY, "limit": 5, "typeahead": "true", "countrySet": "US,CA,MX",
        })

    def test_names_businesses_before_their_address(self):
        self.get.return_value = reply({"results": [CITY, TRUCK_STOP]})
        self.assertEqual(search_places("a"), [
            Place("Denver, CO", Point(39.7, -104.9)),
            Place("Love's Travel Stop, 6930 E Interstate 40, Amarillo, TX 79118", Point(35.2, -101.8)),
        ])


class FetchRoutesTests(TomTomTestCase):
    def test_describes_the_truck_and_trip(self):
        self.get.return_value = reply({"routes": [ROUTE]})
        fetch_routes(DENVER, OMAHA, DEPARTURE, 30_000)
        url, = self.get.call_args.args
        self.assertEqual(
            url, "https://api.tomtom.com/routing/1/calculateRoute/39.7392,-104.9903:41.2565,-95.9345/json"
        )
        self.assertEqual(self.get.call_args.kwargs["params"], {
            "key": KEY,
            "travelMode": "truck",
            "vehicleCommercial": "true",
            "vehicleWeight": 29_484,  # 65,000 lb
            "departAt": "2026-12-28T14:00:00+00:00",
            "traffic": "true",
            "maxAlternatives": 2,
            "extendedRouteRepresentation": ["distance", "travelTime"],
        })
        self.assertGreater(self.get.call_args.kwargs["timeout"], 0)

    def test_reads_every_route_in_miles(self):
        self.get.return_value = reply({"routes": [ROUTE, ROUTE, ROUTE]})
        routes = fetch_routes(DENVER, OMAHA, DEPARTURE, 30_000)
        self.assertEqual(len(routes), 3)
        self.assertEqual(routes[0].points, [Point(39.7, -104.9), Point(39.8, -104.8), Point(39.9, -104.7)])
        self.assertEqual(routes[0].progress, [Progress(0, 0, 0), Progress(2, 2, 200)])
        self.assertEqual(routes[0].distance_miles, 2)
        self.assertEqual(routes[0].duration_seconds, 200)


class FailureTests(TomTomTestCase):
    def assert_fails(self, status, words):
        for call in (lambda: search_places("denver"), lambda: fetch_routes(DENVER, OMAHA, DEPARTURE, 0)):
            with self.assertRaises(TripError) as caught:
                call()
            self.assertEqual(caught.exception.status, status)
            self.assertIn(words, str(caught.exception))
            self.assertNotIn(KEY, "".join(traceback.format_exception(caught.exception)))

    def test_no_answer_hides_the_key(self):
        for error in (requests.Timeout, requests.ConnectionError):
            with self.subTest(error=error.__name__):
                self.get.side_effect = error(f"https://api.tomtom.com/?key={KEY}")
                self.assert_fails(504, "did not answer")

    def test_error_statuses(self):
        for status, body, expected, words in [
            (429, "", 503, "free limit"),
            (401, "", 503, "refused our key"),
            (403, "", 503, "refused our key"),
            (400, {"detailedError": {"code": "NO_ROUTE_FOUND"}}, 422, "No truck route"),
            (400, {"detailedError": {"code": "MAP_MATCHING_FAILURE"}}, 422, "No truck route"),
            (400, {"detailedError": {"code": "OTHER"}}, 502, "had a problem"),
            (500, "<html>", 502, "had a problem"),
        ]:
            with self.subTest(status=status, body=body):
                self.get.return_value = reply(body, status)
                self.assert_fails(expected, words)

    def test_unreadable_answers(self):
        for body in ("not json", "null", {}, {"results": [{}], "routes": [{}]}, {"results": None, "routes": None}):
            with self.subTest(body=body):
                self.get.return_value = reply(body)
                self.assert_fails(502, "could not read")

    @override_settings(TOMTOM_API_KEY="")
    def test_missing_key_makes_no_request(self):
        self.assert_fails(503, "TOMTOM_API_KEY")
        self.get.assert_not_called()
