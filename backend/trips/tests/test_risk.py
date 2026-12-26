from django.test import SimpleTestCase

from trips.risk import Cause, Risk, checkpoint_hazard, rain_risk, snow_risk, wind_risk

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = Risk


class RiskTests(SimpleTestCase):
    def check(self, func, cases):
        for *args, expected in cases:
            with self.subTest(func=func.__name__, args=args):
                self.assertEqual(func(*args), expected)

    def test_wind_thresholds_with_light_load(self):
        self.check(wind_risk, [
            (0, 10_000, LOW), (24.9, 10_000, LOW),
            (25, 10_000, MODERATE), (34.9, 10_000, MODERATE),
            (35, 10_000, HIGH), (44.9, 10_000, HIGH),
            (45, 10_000, SEVERE), (54.9, 10_000, SEVERE),
            (55, 10_000, NO_TRAVEL), (55, 0, NO_TRAVEL),
        ])

    def test_load_rules_start_strictly_above_the_limit(self):
        self.check(wind_risk, [
            (45, 30_000, SEVERE), (45, 30_001, NO_TRAVEL), (54.9, 30_001, NO_TRAVEL),
            (35, 40_000, HIGH), (35, 40_001, SEVERE), (44.9, 40_001, SEVERE),
            (34.9, 80_000, MODERATE),
        ])

    def test_rain_thresholds(self):
        self.check(rain_risk, [
            (0, LOW), (0.09, LOW), (0.10, MODERATE), (0.25, HIGH),
            (0.50, SEVERE), (1.00, SEVERE), (1.01, NO_TRAVEL),
        ])

    def test_snow_thresholds(self):
        self.check(snow_risk, [
            (0, LOW), (0.49, LOW), (0.5, MODERATE), (1.0, HIGH),
            (2.0, SEVERE), (3.0, SEVERE), (3.01, NO_TRAVEL),
        ])

    def test_worst_condition_decides_the_checkpoint(self):
        self.check(checkpoint_hazard, [
            (30, 0.6, 0, 20_000, (SEVERE, Cause.RAIN)),
            (10, 0, 1.5, 20_000, (HIGH, Cause.SNOW)),
            (46, 0.6, 0, 35_000, (NO_TRAVEL, Cause.WIND)),  # Severe rain, but the load tips the wind
        ])

    def test_low_risk_has_no_cause(self):
        self.check(checkpoint_hazard, [(24, 0.09, 0.4, 20_000, (LOW, None))])

    def test_ties_go_to_snow_then_rain_then_wind(self):
        self.check(checkpoint_hazard, [
            (30, 0.1, 0.5, 20_000, (MODERATE, Cause.SNOW)),
            (30, 0.1, 0, 20_000, (MODERATE, Cause.RAIN)),
            (30, 0, 0, 20_000, (MODERATE, Cause.WIND)),
        ])

    def test_bad_weather_values_are_rejected(self):
        for bad in (-1, float("nan")):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                checkpoint_hazard(bad, 0, 0, 20_000)
