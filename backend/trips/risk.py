"""Weather risk at one checkpoint. Units: mph, inches per hour, pounds."""

from enum import IntEnum, StrEnum
from typing import NamedTuple


class Risk(IntEnum):
    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4


class Cause(StrEnum):
    WIND = "wind"
    RAIN = "rain"
    SNOW = "snow"


class Hazard(NamedTuple):
    risk: Risk
    cause: Cause | None  # None when the risk is Low


# Where Moderate, High and Severe begin. A value on a boundary takes the higher level.
WIND_STARTS = (25, 35, 45)
RAIN_STARTS = (0.10, 0.25, 0.50)
SNOW_STARTS = (0.5, 1.0, 2.0)

NO_TRAVEL_WIND = 55  # at or above
SEVERE_RAIN_MAX = 1.00  # No Travel is strictly above
SEVERE_SNOW_MAX = 3.0  # No Travel is strictly above


def _level(value, starts):
    if not value >= 0:  # also rejects NaN, so missing weather never reads as Low
        raise ValueError(f"Invalid weather value: {value}")
    return Risk(sum(value >= start for start in starts))


def wind_risk(mph, load_lb):
    level = _level(mph, WIND_STARTS)
    if mph >= NO_TRAVEL_WIND:
        return Risk.NO_TRAVEL
    if level == Risk.SEVERE and load_lb > 30_000:
        return Risk.NO_TRAVEL
    if level == Risk.HIGH and load_lb > 40_000:
        return Risk.SEVERE
    return level


def rain_risk(inches_per_hour):
    level = _level(inches_per_hour, RAIN_STARTS)
    return Risk.NO_TRAVEL if inches_per_hour > SEVERE_RAIN_MAX else level


def snow_risk(inches_per_hour):
    level = _level(inches_per_hour, SNOW_STARTS)
    return Risk.NO_TRAVEL if inches_per_hour > SEVERE_SNOW_MAX else level


def checkpoint_hazard(wind_mph, rain_in_hr, snow_in_hr, load_lb):
    """The worst single condition decides the checkpoint. In a tie, the first one here is the cause."""
    risk_by_cause = {
        Cause.SNOW: snow_risk(snow_in_hr),
        Cause.RAIN: rain_risk(rain_in_hr),
        Cause.WIND: wind_risk(wind_mph, load_lb),
    }
    cause = max(risk_by_cause, key=risk_by_cause.get)
    risk = risk_by_cause[cause]
    return Hazard(risk, cause if risk > Risk.LOW else None)
