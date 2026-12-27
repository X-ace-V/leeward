"""Scores each route's weather and puts the routes in order, best first."""

from collections import defaultdict
from math import floor

from trips.risk import Risk
from trips.types import RouteScore


def summarise(hazards, checkpoints, duration_seconds):
    """Combine checkpoint hazards, given in checkpoint order, into one route score."""
    miles_by_risk = [0.0] * len(Risk)
    miles_by_hazard = defaultdict(float)
    for hazard, checkpoint in zip(hazards, checkpoints, strict=True):
        miles_by_risk[hazard.risk] += checkpoint.miles_covered
        miles_by_hazard[hazard] += checkpoint.miles_covered

    weighted_miles = sum(risk * miles for risk, miles in enumerate(miles_by_risk))
    return RouteScore(
        miles_by_risk=tuple(miles_by_risk),
        miles_by_hazard=dict(miles_by_hazard),
        average_risk=weighted_miles / sum(miles_by_risk),
        worst_risk=max(hazard.risk for hazard in hazards),
        duration_seconds=duration_seconds,
    )


def rank(scores):
    """Route indexes, best first. Equal routes keep their given order."""
    return sorted(range(len(scores)), key=lambda i: (risk_key(scores[i]), scores[i].duration_seconds))


def risk_key(score):
    """Lower is safer. Routes with the same key have about the same risk, and time decides."""
    return (
        ranked_miles(score, Risk.NO_TRAVEL),
        ranked_miles(score, Risk.SEVERE),
        ranked_miles(score, Risk.HIGH),
        round_half_up(score.average_risk * 100),  # hundredths
    )


def ranked_miles(score, risk):
    """Whole miles, but a short Severe or No Travel stretch never rounds away to zero."""
    miles = score.miles_by_risk[risk]
    least = 1 if risk >= Risk.SEVERE and miles > 0 else 0
    return max(least, round_half_up(miles))


def round_half_up(value):
    # round() sends 12.5 down but 13.5 up, and 25-mile spacing often gives half miles.
    return floor(value + 0.5)
