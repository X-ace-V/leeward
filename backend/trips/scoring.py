"""Scores each route's weather and puts the routes in order, best first."""

from math import floor

from trips.risk import Risk
from trips.types import RouteScore


def summarise(risks, checkpoints, duration_seconds):
    """Combine checkpoint risks, given in checkpoint order, into one route score."""
    miles_by_risk = [0.0] * len(Risk)
    for risk, checkpoint in zip(risks, checkpoints, strict=True):
        miles_by_risk[risk] += checkpoint.miles_covered

    worst_risk = max(risks)
    total_miles = sum(miles_by_risk)
    weighted_miles = sum(risk * miles for risk, miles in enumerate(miles_by_risk))
    return RouteScore(
        miles_by_risk=tuple(miles_by_risk),
        average_risk=weighted_miles / total_miles if total_miles else float(worst_risk),
        worst_risk=worst_risk,
        duration_seconds=duration_seconds,
    )


def rank(scores):
    """Route indexes, best first. Equal routes keep their given order."""
    return sorted(range(len(scores)), key=lambda index: _ranking_key(scores[index]))


def _ranking_key(score):
    return (
        _dangerous_miles(score.miles_by_risk[Risk.NO_TRAVEL]),
        _dangerous_miles(score.miles_by_risk[Risk.SEVERE]),
        _round_half_up(score.miles_by_risk[Risk.HIGH]),
        _round_half_up(score.average_risk * 10),  # tenths
        score.duration_seconds,
    )


def _dangerous_miles(miles):
    """Whole miles, but a short dangerous stretch never rounds away to zero."""
    return max(1, _round_half_up(miles)) if miles > 0 else 0


def _round_half_up(value):
    # round() sends 12.5 down but 13.5 up, and 25-mile spacing often gives half miles.
    return floor(value + 0.5)
