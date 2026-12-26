from datetime import UTC, datetime, timedelta

from django.test import SimpleTestCase

from trips.checkpoints import place_checkpoints, simplify
from trips.types import Point, Progress, Route, TripError

DEPARTURE = datetime(2026, 12, 28, 14, tzinfo=UTC)


def straight_route(miles, seconds=3600):
    """Due north from the equator, one degree long, whatever its length in miles."""
    return Route(
        points=[Point(0, 0), Point(1, 0)],
        progress=[Progress(0, 0, 0), Progress(1, miles, seconds)],
        distance_miles=miles,
        duration_seconds=seconds,
    )


class PlaceCheckpointsTests(SimpleTestCase):
    def check_miles(self, distance, spacing, expected):
        checkpoints = place_checkpoints(straight_route(distance), DEPARTURE, spacing)
        self.assertEqual([c.mile for c in checkpoints], expected)
        self.assertAlmostEqual(sum(c.miles_covered for c in checkpoints), distance)

    def test_start_every_spacing_and_destination(self):
        self.check_miles(60, 25, [0, 25, 50, 60])

    def test_exact_multiple_has_one_checkpoint_at_the_end(self):
        self.check_miles(50, 25, [0, 25, 50])

    def test_nearly_exact_multiple_has_one_checkpoint_at_the_end(self):
        self.check_miles(50.000001, 25, [0, 25, 50.000001])
        self.check_miles(49.999999, 25, [0, 25, 49.999999])

    def test_five_miles_is_the_smallest_spacing(self):
        self.check_miles(12, 5, [0, 5, 10, 12])

    def test_route_shorter_than_spacing_has_start_and_end(self):
        self.check_miles(8, 25, [0, 8])

    def test_route_between_two_places_at_the_same_spot_is_refused(self):
        for miles in (0, 0.01):
            with self.subTest(miles=miles), self.assertRaises(TripError) as caught:
                place_checkpoints(straight_route(miles), DEPARTURE, 25)
            self.assertEqual(caught.exception.status, 400)
            self.assertIn("at the same spot", str(caught.exception))
        self.check_miles(0.02, 25, [0, 0.02])

    def test_each_checkpoint_covers_half_the_gap_to_its_neighbours(self):
        checkpoints = place_checkpoints(straight_route(60), DEPARTURE, 25)
        self.assertEqual([c.miles_covered for c in checkpoints], [12.5, 25, 17.5, 5])

    def test_position_and_eta_between_two_points(self):
        _, middle, end = place_checkpoints(straight_route(40, seconds=4000), DEPARTURE, 25)
        self.assertAlmostEqual(middle.point.lat, 0.625)
        self.assertEqual(middle.eta, DEPARTURE + timedelta(seconds=2500))
        self.assertEqual(end.point, Point(1, 0))
        self.assertEqual(end.eta, DEPARTURE + timedelta(seconds=4000))

    def test_position_follows_distance_when_points_are_uneven(self):
        # Points crowd the start, so counting points instead of distance would be wrong.
        route = Route(
            points=[Point(0, 0), Point(0.1, 0), Point(0.2, 0), Point(1, 0)],
            progress=[Progress(0, 0, 0), Progress(3, 100, 6000)],
            distance_miles=100,
            duration_seconds=6000,
        )
        checkpoints = place_checkpoints(route, DEPARTURE, 50)
        self.assertAlmostEqual(checkpoints[1].point.lat, 0.5)

    def test_position_allows_for_narrower_degrees_of_longitude(self):
        # At latitude 60 a degree of longitude is half as long as one of latitude,
        # so 2 degrees east and 1 degree north are 50 miles each.
        route = Route(
            points=[Point(60, 0), Point(60, 2), Point(61, 2)],
            progress=[Progress(0, 0, 0), Progress(2, 100, 6000)],
            distance_miles=100,
            duration_seconds=6000,
        )
        checkpoints = place_checkpoints(route, DEPARTURE, 25)
        expected = [(60, 0), (60, 1), (60, 2), (60.5, 2), (61, 2)]
        for checkpoint, (lat, lon) in zip(checkpoints, expected, strict=True):
            self.assertAlmostEqual(checkpoint.point.lat, lat)
            self.assertAlmostEqual(checkpoint.point.lon, lon)

    def test_each_progress_span_keeps_its_own_speed_and_scale(self):
        # The first 20 miles take an hour, the next 80 take another.
        route = Route(
            points=[Point(0, 0), Point(1, 0), Point(2, 0)],
            progress=[Progress(0, 0, 0), Progress(1, 20, 3600), Progress(2, 100, 7200)],
            distance_miles=100,
            duration_seconds=7200,
        )
        checkpoints = place_checkpoints(route, DEPARTURE, 10)
        self.assertAlmostEqual(checkpoints[1].point.lat, 0.5)
        self.assertEqual(checkpoints[1].eta, DEPARTURE + timedelta(minutes=30))
        self.assertAlmostEqual(checkpoints[6].point.lat, 1.5)
        self.assertEqual(checkpoints[6].eta, DEPARTURE + timedelta(minutes=90))

    def test_repeated_points_are_harmless(self):
        route = Route(
            points=[Point(0, 0), Point(0, 0), Point(1, 0), Point(1, 0)],
            progress=[Progress(0, 0, 0), Progress(1, 0, 0), Progress(3, 20, 1200)],
            distance_miles=20,
            duration_seconds=1200,
        )
        checkpoints = place_checkpoints(route, DEPARTURE, 10)
        self.assertEqual([c.point.lat for c in checkpoints], [0, 0.5, 1])


class SimplifyTests(SimpleTestCase):
    def test_short_line_is_unchanged(self):
        points = [Point(i / 1000, 0) for i in range(3_000)]
        self.assertEqual(simplify(points), points)

    def test_long_line_is_thinned_and_keeps_its_ends(self):
        points = [Point(i / 1000, 0) for i in range(40_000)]
        thinned = simplify(points)
        self.assertLessEqual(len(thinned), 3_000)
        self.assertGreater(len(thinned), 2_000)
        self.assertEqual((thinned[0], thinned[-1]), (points[0], points[-1]))

    def test_far_apart_points_survive_next_to_crowded_ones(self):
        crowded = [Point(0, i / 1_000_000) for i in range(5_000)]
        corners = [Point(1, 0), Point(1, 1), Point(2, 1)]
        self.assertEqual(simplify(crowded + corners)[-3:], corners)
