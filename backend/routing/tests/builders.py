"""Small builders so each test states only what matters to it."""

from datetime import UTC, datetime, timedelta

from routing.domain.models import (
    Checkpoint,
    Coordinate,
    HourlyWeather,
    RiskLevel,
    Stop,
    TruckRoute,
)

NOON = datetime(2027, 1, 5, 12, tzinfo=UTC)
MILES_PER_DEGREE_LAT = 69.09


def weather(
    wind: float = 0, rain: float = 0, snow: float = 0, time: datetime = NOON, gust: float = 0
) -> HourlyWeather:
    return HourlyWeather(time, wind, gust, rain, snow)


def route(*points: tuple[float, float], miles: float = 100, hours: float = 2) -> TruckRoute:
    """A route through (lat, lon) points, evenly spaced in distance and time."""
    last = len(points) - 1
    return TruckRoute(
        geometry=tuple(Coordinate(*point) for point in points),
        miles=tuple(miles * index / last for index in range(last + 1)),
        seconds=tuple(hours * 3600 * index / last for index in range(last + 1)),
        miles_by_road={},
    )


def checkpoints(risks: list[RiskLevel], spacing: float = 10) -> list[Checkpoint]:
    return [
        Checkpoint(
            Stop(index * spacing, Coordinate(0, 0), NOON + timedelta(hours=index)), weather(), risk
        )
        for index, risk in enumerate(risks)
    ]
