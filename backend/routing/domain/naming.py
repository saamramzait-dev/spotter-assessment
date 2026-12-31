"""Route names a driver recognises, such as "Via Omaha and Quad Cities".

Built from the cities each route passes. The routing service's own road names are not reliable
over long distances: it keeps the first name when one interstate continues as another.
"""

from collections.abc import Sequence

from .alternatives import Hub
from .geometry import distance_miles
from .models import TruckRoute

ON_ROUTE_MILES = 12.0


def name_routes(routes: Sequence[TruckRoute], hubs: Sequence[Hub]) -> list[str]:
    """Name each route after cities the others don't pass. The first route is the direct one."""
    cities = [_cities_along(route, hubs) for route in routes]
    names: list[str] = []
    for index, route in enumerate(routes):
        elsewhere = {city for other, found in enumerate(cities) if other != index for city in found}
        unique = [city for city in cities[index] if city not in elsewhere]
        if len(unique) > 1:
            name = f"Via {unique[0]} and {unique[-1]}"
        elif unique:
            name = f"Via {unique[0]}"
        elif index == 0:
            name = "Most direct route"
        else:
            others = [other for other in routes if other is not route]
            name = f"Via {_own_road(route, others)}"
        names.append(name if name not in names else f"{name} ({index + 1})")
    return names


def _own_road(route: TruckRoute, others: Sequence[TruckRoute]) -> str:
    """The road this route uses for the most miles beyond what any other route does."""

    def extra_miles(road: str) -> float:
        elsewhere = max((other.miles_by_road.get(road, 0.0) for other in others), default=0.0)
        return route.miles_by_road[road] - elsewhere

    road = max(route.miles_by_road, key=extra_miles, default="local roads")
    # Some roads list several names: "Denver-Boulder Turnpike, US 36".
    return road.split(",")[0]


def _cities_along(route: TruckRoute, hubs: Sequence[Hub]) -> list[str]:
    """Cities on the route in travel order, leaving out both ends of the trip."""
    step = max(1, len(route.geometry) // 400)
    points = list(zip(route.geometry, route.miles, strict=True))[::step]
    lats = [point.lat for point, _ in points]
    lons = [point.lon for point, _ in points]
    margin = 0.08 * route.distance_miles
    found: list[tuple[float, str]] = []
    for hub in hubs:
        lat, lon = hub.position.lat, hub.position.lon
        if not (min(lats) - 1 < lat < max(lats) + 1 and min(lons) - 1 < lon < max(lons) + 1):
            continue
        gap, mile = min((distance_miles(hub.position, point), mile) for point, mile in points)
        if gap <= ON_ROUTE_MILES and margin <= mile <= route.distance_miles - margin:
            found.append((mile, hub.name))
    return [name for _, name in sorted(found)]
