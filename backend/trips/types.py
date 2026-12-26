"""Data passed between the trip modules."""

from dataclasses import dataclass
from datetime import datetime
from typing import NamedTuple

from trips.risk import Hazard


class TripError(Exception):
    """A failure whose message is written for the driver."""

    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


class Point(NamedTuple):
    lat: float
    lon: float


@dataclass(frozen=True)
class Place:
    name: str
    point: Point


@dataclass(frozen=True)
class Progress:
    """How far, and how long, the truck has driven when it reaches points[index]."""

    index: int
    miles: float
    seconds: float


@dataclass(frozen=True)
class Route:
    points: list[Point]
    progress: list[Progress]  # ordered, from the first point to the last
    distance_miles: float
    duration_seconds: float


@dataclass(frozen=True)
class Checkpoint:
    point: Point
    mile: float
    eta: datetime  # UTC
    miles_covered: float  # road this checkpoint stands for


@dataclass(frozen=True)
class Weather:
    wind_mph: float
    rain_in_hr: float
    snow_in_hr: float


type Forecast = dict[datetime, Weather]  # keyed by full UTC hour


@dataclass(frozen=True)
class RouteScore:
    miles_by_risk: tuple[float, ...]  # indexed by Risk
    miles_by_hazard: dict[Hazard, float]
    average_risk: float
    worst_risk: int
    duration_seconds: float
