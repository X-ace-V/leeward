from django.test import SimpleTestCase

from trips.answer import badges, can_travel, explain
from trips.risk import Cause, Hazard, Risk
from trips.scoring import rank, summarise
from trips.tests.test_scoring import checkpoint

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = Risk
WIND, RAIN, SNOW = Cause
ROUTE_MILES = 2_000


def score(*stretches, minutes=60, seconds=0):
    """A route with the given (miles, risk, cause), and Low risk on the rest of its road."""
    calm_miles = ROUTE_MILES - sum(miles for miles, *_ in stretches)
    return summarise(
        [Hazard(LOW, None), *(Hazard(risk, cause) for _, risk, cause in stretches)],
        [checkpoint(miles) for miles in (calm_miles, *(miles for miles, *_ in stretches))],
        minutes * 60 + seconds,
    )


CALM = score()
DEADLY = score((10, NO_TRAVEL, WIND))


class AnswerTests(SimpleTestCase):
    def check(self, scores, reason, *expected_badges):
        self.assertEqual(rank(scores), list(range(len(scores))), "The example is not best first")
        self.assertEqual(explain(scores), reason)
        self.assertEqual(badges(scores), list(expected_badges))

    def test_only_one_route(self):
        self.check([score((50, SEVERE, SNOW))], "It is the only truck route we found.", [])

    def test_no_safe_route(self):
        too_dangerous = (
            "goes through weather that is too dangerous for your truck and load. "
            "Try leaving at another time."
        )
        self.check([DEADLY], f"The only route {too_dangerous}", [])
        self.check([DEADLY, score((20, NO_TRAVEL, WIND))], f"Every route {too_dangerous}", [], [])

    def test_can_travel_while_the_best_route_is_open(self):
        self.assertTrue(can_travel([CALM, DEADLY]))
        self.assertFalse(can_travel([DEADLY, DEADLY]))

    def test_fastest_and_safest(self):
        self.check(
            [CALM, score((40, HIGH, WIND), minutes=70)],
            "It is the fastest, and also the safest.",
            ["Safest", "Fastest"], [],
        )

    def test_fastest_and_safer_than_some(self):
        self.check(
            [CALM, score(minutes=65), score((40, HIGH, WIND), minutes=70)],
            "It is the fastest, and no other route is safer.",
            ["Fastest"], [], [],
        )

    def test_fastest_with_about_the_same_risk(self):
        self.check(
            [score((40.4, HIGH, RAIN)), score((39.6, HIGH, RAIN), minutes=70)],
            "It is the fastest, and the weather risk is about the same on every route.",
            ["Fastest"], [],
        )

    def test_a_little_moderate_risk_is_not_called_fine(self):
        self.check(
            [CALM, score((5, MODERATE, RAIN), minutes=70)],
            "It is the fastest, and the weather risk is about the same on every route.",
            ["Fastest"], [],
        )

    def test_low_risk_everywhere(self):
        self.check(
            [CALM, score(minutes=70)],
            "It is the fastest, and the weather is fine on every route.",
            ["Fastest"], [],
        )

    def test_times_that_look_the_same_have_no_fastest(self):
        self.check(
            [CALM, score(seconds=20)],
            "It is as fast as any route, and the weather is fine on every route.",
            [], [],
        )
        self.check(
            [score(seconds=20), score((40, HIGH, WIND))],
            "It is as fast as any route, and also the safest.",
            ["Safest"], [],
        )

    def test_slower_but_avoids_the_risk(self):
        for risk, name in ((HIGH, "High"), (SEVERE, "Severe"), (NO_TRAVEL, "No Travel")):
            with self.subTest(risk=name):
                self.check(
                    [score((1, MODERATE, WIND), minutes=161), score((90, risk, SNOW))],
                    f"It takes 1 h 41 min longer than Route 2, but avoids 90 miles of {name} risk in snow.",
                    ["Safest"], ["Fastest"],
                )

    def test_compares_with_the_fastest_route_not_the_next_best(self):
        self.check(
            [score(minutes=90), score((5, HIGH, WIND), minutes=80), score((1200, HIGH, RAIN))],
            "It takes 30 min longer than Route 3, but avoids 1,200 miles of High risk in rain.",
            ["Safest"], [], ["Fastest"],
        )

    def test_slower_with_less_of_the_risk(self):
        for best_miles, fastest_miles, text in (
            (40, 130, "has 40 instead of 130 miles"),
            (0.4, 12, "has under 1 instead of 12 miles"),
            (0.4, 0.6, "has under 1 instead of 1 mile"),
        ):
            with self.subTest(text=text):
                self.check(
                    [score((best_miles, HIGH, SNOW), minutes=120), score((fastest_miles, HIGH, SNOW))],
                    f"It takes 1 h longer than Route 2, but {text} of High risk in snow.",
                    ["Safest"], ["Fastest"],
                )

    def test_a_short_severe_stretch_is_not_avoided(self):
        self.check(
            [score((0.2, SEVERE, WIND), minutes=61), score((3, SEVERE, WIND))],
            "It takes 1 min longer than Route 2, but has 1 instead of 3 miles of Severe risk in wind.",
            ["Safest"], ["Fastest"],
        )

    def test_names_the_weather_only_when_it_causes_most_of_the_miles(self):
        for best, fastest, cause in (
            ([], [(60, HIGH, SNOW), (30, HIGH, WIND)], ", mostly in snow"),
            ([], [(45, HIGH, SNOW), (45, HIGH, WIND)], ""),
            ([(10, HIGH, RAIN)], [(90, HIGH, SNOW)], ""),
            ([(10, HIGH, SNOW)], [(60, HIGH, SNOW), (30, HIGH, WIND)], ", mostly in snow"),
        ):
            with self.subTest(best=best, fastest=fastest):
                reason = explain([score(*best, minutes=70), score(*fastest)])
                self.assertEqual(reason.partition("90 miles of High risk")[2], f"{cause}.")

    def test_slower_with_a_lower_average_risk(self):
        self.check(
            [score((200, MODERATE, WIND), minutes=70), score((600, MODERATE, WIND))],
            "It takes 10 min longer than Route 2, but the weather risk is lower on average.",
            ["Safest"], ["Fastest"],
        )
