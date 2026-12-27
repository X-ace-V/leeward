from datetime import UTC, datetime

from django.test import SimpleTestCase

from trips.risk import Cause, Hazard, Risk
from trips.scoring import rank, summarise
from trips.types import Checkpoint, Point, RouteScore

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = Risk
CALM = Hazard(LOW, None)


def checkpoint(miles_covered):
    return Checkpoint(Point(0, 0), 0, datetime(2026, 12, 28, tzinfo=UTC), miles_covered)


def score(high=0, severe=0, no_travel=0, average=1.0, seconds=3600):
    return RouteScore((0, 0, high, severe, no_travel), {}, average, LOW, seconds)


class SummariseTests(SimpleTestCase):
    def test_miles_average_and_worst(self):
        result = summarise(
            [CALM, Hazard(HIGH, Cause.SNOW), CALM, Hazard(SEVERE, Cause.WIND)],
            [checkpoint(m) for m in (10, 20, 10, 10)],
            5400,
        )
        self.assertEqual(result.miles_by_risk, (20, 0, 20, 10, 0))
        self.assertEqual(
            result.miles_by_hazard, {CALM: 20, (HIGH, Cause.SNOW): 20, (SEVERE, Cause.WIND): 10}
        )
        self.assertAlmostEqual(result.average_risk, 1.4)  # (20 * 2 + 10 * 3) / 50
        self.assertEqual(result.worst_risk, SEVERE)
        self.assertEqual(result.duration_seconds, 5400)

    def test_every_checkpoint_needs_a_hazard(self):
        with self.assertRaises(ValueError):
            summarise([CALM], [checkpoint(5), checkpoint(5)], 600)


class RankTests(SimpleTestCase):
    def check_better(self, better, worse):
        # Both input orders, so a tie cannot pass by luck.
        self.assertEqual(rank([better, worse]), [0, 1])
        self.assertEqual(rank([worse, better]), [1, 0])

    def check_tied(self, a, b):
        self.assertEqual(rank([a, b]), [0, 1])
        self.assertEqual(rank([b, a]), [0, 1])

    def test_each_rule_alone(self):
        for rule in ("no_travel", "severe", "high", "average", "seconds"):
            with self.subTest(rule=rule):
                self.check_better(score(**{rule: 1}), score(**{rule: 2}))

    def test_each_rule_outweighs_all_later_rules(self):
        self.check_better(score(severe=90), score(no_travel=1))
        self.check_better(score(high=90), score(severe=1))
        self.check_better(score(average=1.9), score(high=1, average=0.1))
        self.check_better(score(average=0.5, seconds=9000), score(average=0.51, seconds=60))

    def test_orders_three_routes(self):
        self.assertEqual(rank([score(severe=5), score(no_travel=1), score(high=5)]), [2, 0, 1])

    def test_tiny_dangerous_stretch_never_rounds_away(self):
        self.check_better(score(seconds=9000), score(no_travel=0.01, seconds=60))
        self.check_better(score(seconds=9000), score(severe=0.01, seconds=60))

    def test_small_differences_do_not_outweigh_a_faster_route(self):
        for rule, a_little_worse, a_little_better in (
            ("no_travel", 10.4, 9.6),
            ("severe", 10.4, 9.6),
            ("high", 0.4, 0),
            ("average", 1.004, 0.996),
        ):
            with self.subTest(rule=rule):
                self.check_better(
                    score(**{rule: a_little_worse}, seconds=3600),
                    score(**{rule: a_little_better}, seconds=7200),
                )

    def test_half_miles_always_round_up(self):
        self.check_tied(score(high=12.5), score(high=13))
        self.check_better(score(high=12), score(high=12.5))

    def test_equal_routes_keep_their_order(self):
        self.check_tied(score(), score())

    def test_no_routes(self):
        self.assertEqual(rank([]), [])
