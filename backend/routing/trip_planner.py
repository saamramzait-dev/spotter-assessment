"""Plans a trip: routes, checkpoints, weather at each arrival time, risk and ranking."""

import hashlib
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime

from django.core.cache import cache

from .data.interstate_hubs import INTERSTATE_HUBS
from .domain.checkpoints import build_stops
from .domain.forecast_points import assign_forecast_points
from .domain.models import Checkpoint, Coordinate, HourlyWeather, Stop, TruckRoute
from .domain.naming import name_routes
from .domain.ranking import RouteScore, recommend, score_route
from .domain.risk import classify
from .forecasts import fetch_forecasts, forecast_at
from .route_finder import FoundRoutes, find_routes

# A typical empty tractor and trailer. Used for road weight limits only, not for the risk rules.
EMPTY_TRUCK_LB = 35_000
# Open-Meteo's free limit is 600 locations a minute.
MAX_FORECAST_POINTS = 400
ROUTE_CACHE_SECONDS = 60 * 60


@dataclass(frozen=True, slots=True)
class TripRequest:
    origin: Coordinate
    destination: Coordinate
    departure_at: datetime
    load_weight_lb: int
    interval_miles: int


@dataclass(frozen=True, slots=True)
class PlannedRoute:
    name: str
    route: TruckRoute
    checkpoints: list[Checkpoint]
    score: RouteScore


@dataclass(frozen=True, slots=True)
class TripPlan:
    """Routes from best to worst. When one is recommended, it is the first."""

    routes: list[PlannedRoute]
    has_recommendation: bool
    reason: str
    is_complete: bool


def plan_trip(trip: TripRequest) -> TripPlan:
    found = _routes_for(trip)
    routes = found.routes
    stops = [build_stops(route, trip.interval_miles, trip.departure_at) for route in routes]
    forecasts = _forecasts_for(stop for route_stops in stops for stop in route_stops)

    planned = []
    for name, route, route_stops in zip(
        name_routes(routes, INTERSTATE_HUBS), routes, stops, strict=True
    ):
        checkpoints = [_check(stop, forecasts, trip.load_weight_lb) for stop in route_stops]
        score = score_route(checkpoints, route.duration_seconds)
        planned.append(PlannedRoute(name, route, checkpoints, score))

    result = recommend([route.score for route in planned])
    return TripPlan(
        routes=[planned[index] for index in result.order],
        has_recommendation=result.recommended is not None,
        reason=result.reason,
        is_complete=found.is_complete,
    )


def _check(
    stop: Stop, forecasts: dict[Coordinate, tuple[HourlyWeather, ...]], load_weight_lb: int
) -> Checkpoint:
    weather = forecast_at(forecasts[stop.position], stop.eta)
    return Checkpoint(stop, weather, classify(weather, load_weight_lb))


def _forecasts_for(stops: Iterable[Stop]) -> dict[Coordinate, tuple[HourlyWeather, ...]]:
    """The forecast for every stop's position."""
    stops = list(stops)
    assigned = assign_forecast_points((stop.position for stop in stops), MAX_FORECAST_POINTS)
    etas = [stop.eta for stop in stops]
    by_point = fetch_forecasts(assigned.values(), min(etas), max(etas))
    return {position: by_point[point] for position, point in assigned.items()}


def _routes_for(trip: TripRequest) -> FoundRoutes:
    name = f"routes:{trip.origin}:{trip.destination}:{trip.load_weight_lb}"
    key = hashlib.sha256(name.encode()).hexdigest()
    found = cache.get(key)
    if found is None:
        found = find_routes(trip.origin, trip.destination, trip.load_weight_lb + EMPTY_TRUCK_LB)
        # Keep only full answers, so trying again can find the missing routes.
        if found.is_complete:
            cache.set(key, found, ROUTE_CACHE_SECONDS)
    return found
