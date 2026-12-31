"""Hourly weather and risk around the routes, for the map's heatmap."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta

from .domain.corridor import CorridorGrid, build_corridor_grid
from .domain.models import Coordinate, HourlyWeather, RiskLevel
from .domain.risk import classify
from .forecasts import fetch_forecasts, forecast_at

# At least the 48 hours the brief asks for, and enough for the longest drives.
MIN_HOURS = 48
MAX_HOURS = 96
# With the checkpoints' own points, one trip stays below Open-Meteo's 600 locations a minute.
MAX_GRID_POINTS = 150


@dataclass(frozen=True, slots=True)
class CorridorHour:
    """Weather and risk at every grid point, in the order of `grid.cells`."""

    weather: list[HourlyWeather]
    risk: list[RiskLevel]


@dataclass(frozen=True, slots=True)
class CorridorWeather:
    grid: CorridorGrid
    hours: list[CorridorHour]


def corridor_weather(
    positions: Sequence[Coordinate], departure_at: datetime, load_weight_lb: int, hours: int
) -> CorridorWeather:
    """Every hour from departure to `hours` later, or to the end of the forecast."""
    grid = build_corridor_grid(positions, MAX_GRID_POINTS)
    points = grid.points
    moments = [departure_at + timedelta(hours=hour) for hour in range(hours + 1)]
    forecasts = fetch_forecasts(points, moments[0], moments[-1])
    forecast_end = min(series[-1].time for series in forecasts.values())

    corridor_hours = []
    for moment in moments:
        if moment > forecast_end:
            break
        weather = [forecast_at(forecasts[point], moment) for point in points]
        risk = [classify(item, load_weight_lb) for item in weather]
        corridor_hours.append(CorridorHour(weather, risk))
    return CorridorWeather(grid, corridor_hours)
