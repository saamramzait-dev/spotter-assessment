"""Finding routes that really differ from the direct one.

The routing service only offers its own alternatives on short trips. For longer ones we route
through interstate cities to either side of the direct road, then keep the results that are
different enough and not unreasonably long. Where that isn't enough, we look for ways around parts
of the direct road.
"""

import math
from bisect import bisect_left
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from .geometry import MILES_PER_DEGREE, distance_miles, interpolate
from .models import Coordinate, TruckRoute

MAX_ROUTES = 3
MAX_VIA_CITIES = 5
MAX_DETOUR_RATIO = 1.45
MAX_DURATION_RATIO = 1.5
MAX_SHARED_ROAD = 0.75
MAX_SHARED_ROAD_TO_FILL = 0.85

# The routing service refuses to avoid an area on trips over 93 miles.
MAX_SECTION_MILES = 76.0
SECTION_SHARE = 0.56
SECTION_CENTERS = (0.5, 0.3, 0.7)
MAX_AVOID_REACH_MILES = 2.8
# Two passes this close together are on the same road.
SAME_ROAD_DEGREES = 1 / 300
MIN_OFF_ROAD_MILES = 1.5

Cell = tuple[int, int]


@dataclass(frozen=True, slots=True)
class Hub:
    name: str
    position: Coordinate


@dataclass(frozen=True, slots=True)
class DetourSection:
    """A stretch of the direct road, and a box on it (south-west, north-east) to go around."""

    start: Coordinate
    end: Coordinate
    avoid: tuple[Coordinate, Coordinate]


def choose_via_cities(route: TruckRoute, hubs: Iterable[Hub]) -> list[Hub]:
    """Cities off the direct road, well inside the trip, and spread apart from each other."""
    origin, destination = route.geometry[0], route.geometry[-1]
    straight = distance_miles(origin, destination)
    if straight == 0:
        return []
    road = route.geometry[:: max(1, len(route.geometry) // 300)]

    candidates: list[tuple[float, Hub]] = []
    for hub in hubs:
        to_hub = distance_miles(origin, hub.position)
        from_hub = distance_miles(hub.position, destination)
        detour = (to_hub + from_hub) / straight
        if detour > MAX_DETOUR_RATIO or min(to_hub, from_hub) < 0.15 * straight:
            continue
        off_road = min(distance_miles(hub.position, point) for point in road)
        if off_road >= max(12.0, 0.05 * straight):
            candidates.append((detour, hub))

    chosen: list[Hub] = []
    for _, hub in sorted(candidates, key=lambda candidate: candidate[0]):
        if all(distance_miles(hub.position, other.position) >= 0.15 * straight for other in chosen):
            chosen.append(hub)
        if len(chosen) == MAX_VIA_CITIES:
            break
    return chosen


def side_points(origin: Coordinate, destination: Coordinate) -> list[Coordinate]:
    """Fallback for areas without suitable cities: points to each side of the halfway mark."""
    middle = interpolate(origin, destination, 0.5)
    stretch = math.cos(math.radians(middle.lat))
    east = (destination.lon - origin.lon) * stretch
    north = destination.lat - origin.lat
    return [
        Coordinate(lat=middle.lat - east * share, lon=middle.lon + north * share / stretch)
        for share in (0.2, -0.2, 0.3, -0.3)
    ]


def detour_sections(route: TruckRoute) -> list[DetourSection]:
    """Stretches of the road where the service can look for a way around."""
    half = min(MAX_SECTION_MILES, SECTION_SHARE * route.distance_miles) / 2
    reach = min(MAX_AVOID_REACH_MILES, half / 3) / MILES_PER_DEGREE

    def at(mile: float) -> Coordinate:
        return route.geometry[min(bisect_left(route.miles, mile), len(route.geometry) - 1)]

    sections = []
    for share in SECTION_CENTERS:
        center = share * route.distance_miles
        middle = at(center)
        box = (
            Coordinate(middle.lat - reach, middle.lon - reach),
            Coordinate(middle.lat + reach, middle.lon + reach),
        )
        sections.append(DetourSection(at(center - half), at(center + half), box))
    return sections


def without_spur(route: TruckRoute, via: Coordinate) -> tuple[Coordinate, ...]:
    """The route's path without the drive out to `via` and back along the same road."""
    path = route.geometry
    turn = min(range(len(path)), key=lambda index: distance_miles(path[index], via))
    # The last time the truck passes each place after turning around.
    way_back = {_cell(path[index]): index for index in range(turn, len(path))}
    leave, rejoin = turn, turn
    for index in range(turn + 1):
        lat, lon = _cell(path[index])
        for cell in ((lat + dy, lon + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1)):
            again = way_back.get(cell, index)
            if route.miles[again] - route.miles[index] > route.miles[rejoin] - route.miles[leave]:
                leave, rejoin = index, again
    return path[: leave + 1] + path[rejoin:]


def farthest_from(path: Sequence[Coordinate], road: Sequence[Coordinate]) -> Coordinate | None:
    """The point that best sets `path` apart from `road`, or None when they stay together."""
    road_sample = road[:: max(1, len(road) // 400)]
    farthest, farthest_miles = None, MIN_OFF_ROAD_MILES
    for point in path[:: max(1, len(path) // 150)]:
        miles = min(distance_miles(point, other) for other in road_sample)
        if miles > farthest_miles:
            farthest, farthest_miles = point, miles
    return farthest


def select_routes(direct: TruckRoute, candidates: Iterable[TruckRoute]) -> list[TruckRoute]:
    """The direct route plus the quickest candidates that are worth showing."""
    ordered = sorted(candidates, key=lambda candidate: candidate.duration_seconds)
    usable = [
        route
        for route in ordered
        if route.duration_seconds <= MAX_DURATION_RATIO * direct.duration_seconds
        and not doubles_back(route)
    ]
    kept = [direct]
    # Clearly different routes first; similar ones only fill the places that are left.
    for max_shared in (MAX_SHARED_ROAD, MAX_SHARED_ROAD_TO_FILL):
        for route in usable:
            if len(kept) < MAX_ROUTES and all(
                _shared_road(route, other) <= max_shared for other in kept
            ):
                kept.append(route)
    return kept


def _cell(point: Coordinate) -> Cell:
    return round(point.lat / SAME_ROAD_DEGREES), round(point.lon / SAME_ROAD_DEGREES)


def _cells(points: Sequence[Coordinate], size_degrees: float) -> list[Cell]:
    """The grid cells a route passes through, in order."""
    cells: list[Cell] = []
    for a, b in zip(points, points[1:], strict=False):
        steps = max(1, math.ceil(distance_miles(a, b) / (size_degrees * MILES_PER_DEGREE / 2)))
        for step in range(steps):
            point = interpolate(a, b, step / steps)
            cell = (round(point.lat / size_degrees), round(point.lon / size_degrees))
            if not cells or cells[-1] != cell:
                cells.append(cell)
    return cells


def _shared_road(route: TruckRoute, other: TruckRoute) -> float:
    """Share of `route` that runs along `other`, allowing about two miles either side."""
    size = min(0.03, other.distance_miles / MILES_PER_DEGREE / 40)
    nearby = {
        (lat + dy, lon + dx)
        for lat, lon in _cells(other.geometry, size)
        for dy in (-1, 0, 1)
        for dx in (-1, 0, 1)
    }
    cells = _cells(route.geometry, size)
    return sum(cell in nearby for cell in cells) / len(cells) if cells else 1.0


def doubles_back(route: TruckRoute) -> bool:
    """True when the truck drives a noticeable stretch of the same road twice."""
    last_seen: dict[Cell, int] = {}
    repeated = 0
    for index, cell in enumerate(_cells(route.geometry, 1 / MILES_PER_DEGREE)):
        # Curves revisit a cell within a few steps; doubling back takes longer.
        if index - last_seen.get(cell, index) > 6:
            repeated += 1
        last_seen[cell] = index
    return repeated > max(4.0, 0.02 * route.distance_miles)
