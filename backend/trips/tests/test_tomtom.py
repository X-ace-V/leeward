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
MIAMI = Point(25.7617, -80.1918)  # over 1,700 miles from Denver, so a long trip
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


def straight_route(lat, seconds=1000):
    """About 107 miles due east along one latitude, with its halfway point at longitude -100."""
    return {
        "summary": {"lengthInMeters": 172_000, "travelTimeInSeconds": seconds},
        "legs": [{"points": [{"latitude": lat, "longitude": lon} for lon in (-101, -100, -99)]}],
        "progress": [
            {"pointIndex": i, "distanceInMeters": 86_000 * i, "travelTimeInSeconds": seconds * i / 2}
            for i in range(3)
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
        # Extra routes are asked for by POST. Tests that do not care get none.
        patcher = patch("trips.tomtom.requests.post", return_value=reply({"routes": []}))
        self.post = patcher.start()
        self.addCleanup(patcher.stop)
        patcher = patch("trips.tomtom.time.sleep")
        self.sleep = patcher.start()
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
        without_address = {"address": {}, "position": {"lat": 39.7, "lon": -104.9}}
        self.get.return_value = reply({"results": [CITY, without_address, TRUCK_STOP]})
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
            "avoid": "borderCrossings",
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


class ExtraRouteTests(TomTomTestCase):
    def fetch_latitudes(self, first, *extra):
        """The latitude of each route returned, given TomTom's first reply and its later ones."""
        self.get.return_value = reply({"routes": first})
        self.post.side_effect = extra
        return [route.points[0].lat for route in fetch_routes(DENVER, OMAHA, DEPARTURE, 30_000)]

    def test_three_routes_need_no_extra_request(self):
        self.fetch_latitudes([straight_route(lat) for lat in (40, 41, 42)])
        self.post.assert_not_called()

    def test_adds_only_the_missing_routes(self):
        third = reply({"routes": [straight_route(42)]})
        self.assertEqual(self.fetch_latitudes([straight_route(40), straight_route(41)], third), [40, 41, 42])
        second = reply({"routes": [straight_route(41)]})
        self.assertEqual(self.fetch_latitudes([straight_route(40)], second, third), [40, 41, 42])
        self.assertEqual(self.post.call_count, 3)

    def test_asks_for_the_same_trip_away_from_the_middle_of_each_route(self):
        self.fetch_latitudes([straight_route(40), straight_route(41)], reply({"routes": [straight_route(42)]}))
        self.assertEqual(self.post.call_args.args, self.get.call_args.args)
        self.assertEqual(
            self.post.call_args.kwargs["params"] | {"maxAlternatives": 2}, self.get.call_args.kwargs["params"]
        )
        areas = self.post.call_args.kwargs["json"]["avoidAreas"]["rectangles"]
        for area, lat in zip(areas, (40, 41), strict=True):
            south_west, north_east = area["southWestCorner"], area["northEastCorner"]
            # 5% of 107 miles is 5.3 miles, or 0.077 degrees of latitude and 0.1 of longitude.
            self.assertAlmostEqual(south_west["latitude"], lat - 0.077, 2)
            self.assertAlmostEqual(north_east["latitude"], lat + 0.077, 2)
            self.assertAlmostEqual(south_west["longitude"], -100.1, 2)
            self.assertAlmostEqual(north_east["longitude"], -99.9, 2)

    def test_avoided_areas_stay_within_the_tomtom_limit(self):
        coast_to_coast = straight_route(40)
        coast_to_coast["summary"]["lengthInMeters"] = 4_500_000
        self.fetch_latitudes([coast_to_coast, straight_route(41)], reply({"routes": []}))
        area = self.post.call_args.kwargs["json"]["avoidAreas"]["rectangles"][0]
        height = area["northEastCorner"]["latitude"] - area["southWestCorner"]["latitude"]
        self.assertLess(height * 111, 160)  # km

    def test_unhelpful_extra_routes_are_left_out(self):
        for name, extra in {
            "same middle": reply({"routes": [straight_route(40.01)]}),
            "over twice as long": reply({"routes": [straight_route(42, seconds=2001)]}),
            "none": reply({"routes": []}),
        }.items():
            with self.subTest(name):
                self.assertEqual(self.fetch_latitudes([straight_route(40), straight_route(41)], extra), [40, 41])

    def test_a_failed_extra_request_keeps_the_routes_found(self):
        no_route = {"detailedError": {"code": "NO_ROUTE_FOUND"}}
        for failure in (requests.Timeout(), reply("", 429), reply(no_route, 400), reply("not json")):
            with self.subTest(failure=failure):
                self.assertEqual(self.fetch_latitudes([straight_route(40), straight_route(41)], failure, failure), [40, 41])


class LongTripTests(TomTomTestCase):
    def fetch_latitudes(self, fastest, car=None, via=()):
        """The latitude of each route returned. "via" holds the reply for each way a car could take."""
        via = {f"circle({lat},": answer for lat, answer in dict(via).items()}

        def answer(url, params, **_):
            if params["travelMode"] == "car":
                return car or reply({"routes": [straight_route(lat) for lat in (40, 41, 42)]})
            return next((found for circle, found in via.items() if circle in url), fastest)

        self.get.side_effect = answer
        return [route.points[0].lat for route in fetch_routes(DENVER, MIAMI, DEPARTURE, 30_000)]

    def test_follows_every_way_a_car_could_take(self):
        via = {lat: reply({"routes": [straight_route(lat, seconds)]}) for lat, seconds in ((40, 1000), (41, 1200), (42, 1100))}
        self.assertEqual(self.fetch_latitudes(reply({"routes": [straight_route(40)]}), via=via), [40, 42, 41])
        self.post.assert_not_called()
        asked = [call.kwargs["params"] for call in self.get.call_args_list]
        self.assertCountEqual([params["travelMode"] for params in asked], ["truck", "car", "truck", "truck", "truck"])
        for params in asked:
            if params["travelMode"] == "truck":
                self.assertEqual(params["vehicleWeight"], 29_484)
                self.assertNotIn("maxAlternatives", params)

    def test_never_returns_more_than_three(self):
        via = {lat: reply({"routes": [straight_route(lat)]}) for lat in (40, 41, 42)}
        self.assertEqual(len(self.fetch_latitudes(reply({"routes": [straight_route(39)]}), via=via)), 3)

    def test_leaves_out_the_same_road_and_huge_detours(self):
        via = {
            40: reply({"routes": [straight_route(40.001)]}),
            41: reply({"routes": [straight_route(41, seconds=2001)]}),
            42: reply({"routes": [straight_route(42)]}),
        }
        self.assertEqual(self.fetch_latitudes(reply({"routes": [straight_route(40)]}), via=via), [40, 42])

    def test_the_fastest_route_stands_when_the_others_fail(self):
        fastest = reply({"routes": [straight_route(40)]})
        self.assertEqual(self.fetch_latitudes(fastest, car=reply("", 500)), [40])
        self.assertEqual(self.fetch_latitudes(fastest, via=dict.fromkeys((40, 41, 42), reply("", 500))), [40])

    def test_a_faster_way_replaces_the_first_answer(self):
        via = dict.fromkeys((40, 41, 42), reply({"routes": [straight_route(40.001, seconds=900)]}))
        self.assertEqual(self.fetch_latitudes(reply({"routes": [straight_route(40)]}), via=via), [40.001])

    def test_the_other_ways_stand_when_the_fastest_route_fails(self):
        no_route = reply({"routes": []})
        for failure in (reply("", 500), no_route):
            via = {40: failure, 41: reply({"routes": [straight_route(41, 1200)]}), 42: reply({"routes": [straight_route(42, 1100)]})}
            with self.subTest(status=failure.status_code):
                self.assertEqual(self.fetch_latitudes(failure, via=via), [42, 41])

    def test_fails_when_no_truck_can_go(self):
        for fastest in (reply({"routes": []}), reply({"detailedError": {"code": "NO_ROUTE_FOUND"}}, 400)):
            with self.subTest(status=fastest.status_code), self.assertRaises(TripError) as caught:
                self.fetch_latitudes(fastest)
            self.assertEqual(caught.exception.status, 422)


class FailureTests(TomTomTestCase):
    def test_a_busy_service_is_asked_once_more(self):
        self.get.side_effect = [reply("", 429), reply({"results": [CITY]})]
        self.assertEqual(len(search_places("denver")), 1)
        self.sleep.assert_called_once()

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

    def test_travel_times_must_cover_the_whole_route(self):
        for progress in ([], ROUTE["progress"][:1], ROUTE["progress"][1:]):
            with self.subTest(progress=progress):
                self.get.return_value = reply({"routes": [ROUTE | {"progress": progress}]})
                with self.assertRaises(TripError) as caught:
                    fetch_routes(DENVER, OMAHA, DEPARTURE, 0)
                self.assertIn("could not read", str(caught.exception))

    def test_an_answer_without_routes(self):
        self.get.return_value = reply({"routes": []})
        with self.assertRaises(TripError) as caught:
            fetch_routes(DENVER, OMAHA, DEPARTURE, 0)
        self.assertEqual(caught.exception.status, 422)
        self.assertIn("No truck route", str(caught.exception))

    @override_settings(TOMTOM_API_KEY="")
    def test_missing_key_makes_no_request(self):
        self.assert_fails(503, "TOMTOM_API_KEY")
        self.get.assert_not_called()
