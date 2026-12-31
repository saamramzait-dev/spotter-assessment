"""Choosing which locations to request forecasts for.

The weather service counts every location against a per-minute limit. Most trips stay well below
it. A very long one with close checkpoints doesn't, so neighbours then share a forecast point, no
farther apart than needed. Every checkpoint still uses its own arrival time.
"""

from collections.abc import Iterable

from .geometry import MILES_PER_DEGREE, distance_miles
from .models import Coordinate

SHARING_RADII_MILES = (0.0, 6.0, 11.0, 16.0, 26.0)


def assign_forecast_points(
    positions: Iterable[Coordinate], max_points: int
) -> dict[Coordinate, Coordinate]:
    """Map every position to its forecast point, using the smallest radius that fits the limit."""
    unique = list(dict.fromkeys(positions))
    assigned: dict[Coordinate, Coordinate] = {}
    for radius in SHARING_RADII_MILES:
        assigned = _assign(unique, radius)
        if len(set(assigned.values())) <= max_points:
            break
    return assigned


def _assign(positions: list[Coordinate], radius: float) -> dict[Coordinate, Coordinate]:
    points: dict[Coordinate, None] = {}
    assigned: dict[Coordinate, Coordinate] = {}
    for position in positions:
        # About a yard. Coarser rounding can land in a neighbouring forecast cell.
        rounded = Coordinate(round(position.lat, 5), round(position.lon, 5))
        shared = rounded if rounded in points else _closest(position, points, radius)
        if shared is None:
            points[rounded] = None
        assigned[position] = shared or rounded
    return assigned


def _closest(
    position: Coordinate, points: Iterable[Coordinate], radius: float
) -> Coordinate | None:
    if radius == 0:
        return None
    reach = radius / MILES_PER_DEGREE
    nearby = [
        (distance_miles(position, point), point)
        for point in points
        if abs(point.lat - position.lat) <= reach
    ]
    gap, point = min(nearby, default=(radius + 1, position), key=lambda item: item[0])
    return point if gap <= radius else None
