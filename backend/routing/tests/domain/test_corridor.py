import math

import pytest

from routing.domain.corridor import build_corridor_grid
from routing.domain.geometry import distance_miles
from routing.domain.models import Coordinate

SHORT = [Coordinate(40.0, -105 + index / 2) for index in range(5)]
COAST_TO_COAST = [
    Coordinate(lat + 3 * math.sin(index / 40), -118 + index * 44 / 280)
    for lat in (34, 37, 41)
    for index in range(281)
]


@pytest.mark.parametrize("positions", [SHORT, COAST_TO_COAST])
def test_covers_every_position_within_the_limit(positions: list[Coordinate]) -> None:
    grid = build_corridor_grid(positions, max_points=150)

    points = grid.points
    assert len(points) <= 150
    for position in positions:
        assert min(distance_miles(position, point) for point in points) <= grid.reach_miles * 0.65


def test_the_grid_has_room_for_the_whole_reach() -> None:
    grid = build_corridor_grid(SHORT, max_points=150)

    north_east = grid.point_at((grid.columns - 1, grid.rows - 1))
    for corner, end in ((grid.south_west, SHORT[0]), (north_east, SHORT[-1])):
        assert distance_miles(Coordinate(corner.lat, end.lon), end) >= grid.reach_miles - 0.5
        assert distance_miles(Coordinate(end.lat, corner.lon), end) >= grid.reach_miles - 0.5


def test_short_trips_get_a_finer_grid() -> None:
    short = build_corridor_grid(SHORT, max_points=150)
    long = build_corridor_grid(COAST_TO_COAST, max_points=150)

    assert short.lat_step < long.lat_step
