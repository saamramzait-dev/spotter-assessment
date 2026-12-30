"""Hourly weather and risk around the routes, for the map's heatmap."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta

from .domain.corridor import CorridorGrid, build_corridor_grid
from .domain.models import Coordinate, HourlyWeather, RiskLevel
from .domain.risk import classify
from .forecasts import fetch_forecasts, forecast_at

FORECAST_HOURS = 48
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
    positions: Sequence[Coordinate], departure_at: datetime, load_weight_lb: int
) -> CorridorWeather:
    """Every hour from departure to 48 hours later."""
    grid = build_corridor_grid(positions, MAX_GRID_POINTS)
    points = grid.points
    moments = [departure_at + timedelta(hours=hour) for hour in range(FORECAST_HOURS + 1)]
    forecasts = fetch_forecasts(points, moments[0], moments[-1])

    hours = []
    for moment in moments:
        weather = [forecast_at(forecasts[point], moment) for point in points]
        hours.append(CorridorHour(weather, [classify(item, load_weight_lb) for item in weather]))
    return CorridorWeather(grid, hours)
