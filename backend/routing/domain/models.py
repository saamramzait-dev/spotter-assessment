"""Plain data shared by the planning steps. No I/O here or anywhere in `domain`."""

from dataclasses import dataclass
from datetime import datetime
from enum import IntEnum


class RiskLevel(IntEnum):
    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4


@dataclass(frozen=True, slots=True)
class Coordinate:
    lat: float
    lon: float


@dataclass(frozen=True, slots=True)
class TruckRoute:
    """A road route with the running distance and drive time at every vertex."""

    geometry: tuple[Coordinate, ...]
    miles: tuple[float, ...]
    seconds: tuple[float, ...]
    miles_by_road: dict[str, float]

    @property
    def distance_miles(self) -> float:
        return self.miles[-1]

    @property
    def duration_seconds(self) -> float:
        return self.seconds[-1]


@dataclass(frozen=True, slots=True)
class HourlyWeather:
    """Wind is measured at `time`. Rain and snow are totals for the hour ending at `time`."""

    time: datetime
    wind_mph: float
    gust_mph: float
    rain_in_per_hr: float
    snow_in_per_hr: float


@dataclass(frozen=True, slots=True)
class Stop:
    """Where and when the truck passes a checkpoint."""

    mile: float
    position: Coordinate
    eta: datetime


@dataclass(frozen=True, slots=True)
class Checkpoint:
    stop: Stop
    weather: HourlyWeather
    risk: RiskLevel
