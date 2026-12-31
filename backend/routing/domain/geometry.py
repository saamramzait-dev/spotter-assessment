import math
from collections.abc import Sequence

from .models import Coordinate

EARTH_RADIUS_MILES = 3958.8
MILES_PER_DEGREE = 69.0


def distance_miles(a: Coordinate, b: Coordinate) -> float:
    lat_a, lat_b = math.radians(a.lat), math.radians(b.lat)
    half_lat = (lat_b - lat_a) / 2
    half_lon = math.radians(b.lon - a.lon) / 2
    h = math.sin(half_lat) ** 2 + math.cos(lat_a) * math.cos(lat_b) * math.sin(half_lon) ** 2
    return 2 * EARTH_RADIUS_MILES * math.asin(math.sqrt(h))


def interpolate(a: Coordinate, b: Coordinate, ratio: float) -> Coordinate:
    return Coordinate(a.lat + (b.lat - a.lat) * ratio, a.lon + (b.lon - a.lon) * ratio)


def simplify(points: Sequence[Coordinate], tolerance_degrees: float) -> list[Coordinate]:
    """Douglas-Peucker: drop vertices that sit within the tolerance of a straight line."""
    keep = {0, len(points) - 1}
    pending = [(0, len(points) - 1)]
    while pending:
        start, end = pending.pop()
        a, b = points[start], points[end]
        dx, dy = b.lon - a.lon, b.lat - a.lat
        length = math.hypot(dx, dy)
        farthest, farthest_offset = start, tolerance_degrees
        for index in range(start + 1, end):
            px, py = points[index].lon - a.lon, points[index].lat - a.lat
            offset = abs(dy * px - dx * py) / length if length else math.hypot(px, py)
            if offset > farthest_offset:
                farthest, farthest_offset = index, offset
        if farthest != start:
            keep.add(farthest)
            pending += [(start, farthest), (farthest, end)]
    return [points[index] for index in sorted(keep)]
