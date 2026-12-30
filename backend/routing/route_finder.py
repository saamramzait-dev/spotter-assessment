"""Finds up to three truck routes that really differ, using as few requests as possible."""

import logging
from collections.abc import Callable, Iterable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from django.conf import settings

from .clients.errors import UpstreamError, UpstreamErrorCode
from .clients.openrouteservice import fetch_truck_routes
from .data.interstate_hubs import INTERSTATE_HUBS
from .domain.alternatives import (
    MAX_ROUTES,
    DetourSection,
    choose_via_cities,
    detour_sections,
    doubles_back,
    farthest_from,
    select_routes,
    side_points,
    without_spur,
)
from .domain.geometry import distance_miles
from .domain.models import Coordinate, TruckRoute

logger = logging.getLogger(__name__)

# The routing service offers its own alternatives up to 100 km (62 miles) by road, so this leaves
# room for roads that aren't straight.
SHORT_TRIP_MILES = 30
PARALLEL_REQUESTS = 5
# Points closer together than this lead to the same road.
SAME_POINT_MILES = 3.0
BUSY_CODES = {
    UpstreamErrorCode.RATE_LIMITED,
    UpstreamErrorCode.TIMEOUT,
    UpstreamErrorCode.UNREACHABLE,
}


@dataclass(frozen=True, slots=True)
class FoundRoutes:
    """The direct route comes first. Incomplete means that some requests got no answer."""

    routes: list[TruckRoute]
    is_complete: bool


def find_routes(origin: Coordinate, destination: Coordinate, gross_weight_lb: float) -> FoundRoutes:
    return _RouteSearch(origin, destination, gross_weight_lb).run()


class _RouteSearch:
    def __init__(self, origin: Coordinate, destination: Coordinate, gross_weight_lb: float) -> None:
        self.origin = origin
        self.destination = destination
        self.gross_weight_lb = gross_weight_lb
        self.candidates: list[TruckRoute] = []
        self.corrected_points: list[Coordinate] = []
        self.is_busy = False

    def run(self) -> FoundRoutes:
        is_short = distance_miles(self.origin, self.destination) <= SHORT_TRIP_MILES
        self.direct, *self.candidates = self._fetch(
            self.origin, self.destination, with_alternatives=is_short
        )
        routes = select_routes(self.direct, self.candidates)
        # The likeliest first. Trying more only helps while places are left and requests answered.
        for step in (self._through_cities, self._around_direct_road, self._through_side_points):
            if len(routes) == MAX_ROUTES or self.is_busy:
                break
            step()
            routes = select_routes(self.direct, self.candidates)
        return FoundRoutes(routes, is_complete=len(routes) == MAX_ROUTES or not self.is_busy)

    def _through_cities(self) -> None:
        cities = choose_via_cities(self.direct, INTERSTATE_HUBS)
        self._through([city.position for city in cities])

    def _through_side_points(self) -> None:
        self._through(side_points(self.origin, self.destination))

    def _through(self, points: list[Coordinate]) -> None:
        """Routes through each point, corrected where the point was a drive out and back."""
        answers = self._in_parallel(self._via, points)
        self.candidates += [route for _, route in answers]
        if len(select_routes(self.direct, self.candidates)) < MAX_ROUTES:
            self._through_corrected(
                without_spur(route, point) for point, route in answers if doubles_back(route)
            )

    def _around_direct_road(self) -> None:
        """Routes that leave the direct road for a while, where the service finds a way around."""
        detours = self._in_parallel(self._detour, detour_sections(self.direct))
        self._through_corrected(detour.geometry for _, detour in detours)

    def _through_corrected(self, paths: Iterable[tuple[Coordinate, ...]]) -> None:
        """Request the whole trip again, through the point that sets each path apart."""
        points = []
        for path in paths:
            point = farthest_from(path, self.direct.geometry)
            if point and all(
                distance_miles(point, known) > SAME_POINT_MILES for known in self.corrected_points
            ):
                self.corrected_points.append(point)
                points.append(point)
        self.candidates += [route for _, route in self._in_parallel(self._via, points)]

    def _via(self, point: Coordinate) -> TruckRoute:
        return self._fetch(self.origin, point, self.destination)[0]

    def _detour(self, section: DetourSection) -> TruckRoute:
        return self._fetch(section.start, section.end, avoid=section.avoid)[0]

    def _in_parallel[T](
        self, request: Callable[[T], TruckRoute], items: list[T]
    ) -> list[tuple[T, TruckRoute]]:
        """Every item that got a route. An alternative is optional, so failures are skipped."""
        if self.is_busy or not items:
            return []
        with ThreadPoolExecutor(PARALLEL_REQUESTS) as pool:
            jobs = [(item, pool.submit(request, item)) for item in items]
        answers = []
        for item, job in jobs:
            try:
                answers.append((item, job.result()))
            except UpstreamError as error:
                logger.warning("Alternative route skipped: %s", error)
                self.is_busy = self.is_busy or error.code in BUSY_CODES
        return answers

    def _fetch(
        self,
        *waypoints: Coordinate,
        with_alternatives: bool = False,
        avoid: tuple[Coordinate, Coordinate] | None = None,
    ) -> list[TruckRoute]:
        return fetch_truck_routes(
            list(waypoints),
            self.gross_weight_lb,
            settings.ORS_API_KEY,
            with_alternatives=with_alternatives,
            avoid=avoid,
        )
