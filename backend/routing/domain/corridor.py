"""An even grid of forecast points covering the land around the routes."""

import math
from collections.abc import Sequence
from dataclasses import dataclass, replace

from .geometry import MILES_PER_DEGREE, distance_miles
from .models import Coordinate

FINEST_SPACING_MILES = 15.0
SPACING_STEP = 1.2
# Checkpoints are up to 50 miles apart, so a narrower band would break into separate circles.
MIN_REACH_MILES = 35.0
REACH_PER_SPACING = 1.2


@dataclass(frozen=True, slots=True)
class CorridorGrid:
    """`cells` holds the (column, row) of each point in use, counted from the south-west corner."""

    south_west: Coordinate
    lat_step: float
    lon_step: float
    columns: int
    rows: int
    reach_miles: float
    cells: tuple[tuple[int, int], ...]

    @property
    def points(self) -> list[Coordinate]:
        return [self.point_at(cell) for cell in self.cells]

    def point_at(self, cell: tuple[int, int]) -> Coordinate:
        column, row = cell
        return Coordinate(
            round(self.south_west.lat + row * self.lat_step, 5),
            round(self.south_west.lon + column * self.lon_step, 5),
        )


def build_corridor_grid(positions: Sequence[Coordinate], max_points: int) -> CorridorGrid:
    """The finest grid around `positions` that needs at most `max_points` forecasts."""
    spacing = FINEST_SPACING_MILES
    while True:
        grid = _grid(positions, spacing)
        if len(grid.cells) <= max_points:
            return grid
        spacing *= SPACING_STEP


def _grid(positions: Sequence[Coordinate], spacing: float) -> CorridorGrid:
    reach = max(MIN_REACH_MILES, spacing * REACH_PER_SPACING)
    lats = [position.lat for position in positions]
    lons = [position.lon for position in positions]
    # Degrees of longitude shrink towards the north; the middle keeps the grid roughly square.
    miles_per_lon = MILES_PER_DEGREE * math.cos(math.radians((min(lats) + max(lats)) / 2))
    lat_step, lon_step = spacing / MILES_PER_DEGREE, spacing / miles_per_lon
    lat_reach, lon_reach = reach / MILES_PER_DEGREE, reach / miles_per_lon
    south, west = min(lats) - lat_reach, min(lons) - lon_reach

    grid = CorridorGrid(
        south_west=Coordinate(south, west),
        lat_step=lat_step,
        lon_step=lon_step,
        columns=math.ceil((max(lons) + lon_reach - west) / lon_step) + 1,
        rows=math.ceil((max(lats) + lat_reach - south) / lat_step) + 1,
        reach_miles=reach,
        cells=(),
    )
    span = math.ceil(reach / spacing)
    cells: set[tuple[int, int]] = set()
    for position in positions:
        column, row = (position.lon - west) / lon_step, (position.lat - south) / lat_step
        nearby = {
            (x, y)
            for x in range(max(0, int(column) - span), min(grid.columns, int(column) + span + 2))
            for y in range(max(0, int(row) - span), min(grid.rows, int(row) + span + 2))
        }
        cells |= {
            cell
            for cell in nearby - cells
            if distance_miles(position, grid.point_at(cell)) <= reach
        }
    return replace(grid, cells=tuple(sorted(cells)))
