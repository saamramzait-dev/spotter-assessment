"""Checks what comes in and shapes what goes out."""

from datetime import timedelta
from typing import Any

from django.utils import timezone
from rest_framework import serializers

from .clients.places import Place
from .corridor_weather import MAX_HOURS, MIN_HOURS, CorridorWeather
from .domain.geometry import simplify
from .domain.models import Checkpoint, Coordinate, RiskLevel
from .trip_planner import PlannedRoute, TripPlan, TripRequest

MAX_LOAD_LB = 80_000
# Forecasts reach 16 days ahead; the rest is left for the drive itself.
MAX_DAYS_AHEAD = 12
INTERVAL_CHOICES = (10, 25, 50)
# Three coast-to-coast routes with a checkpoint every 10 miles stay well below this.
MAX_CORRIDOR_POSITIONS = 2_000
# About 300 yards: invisible on the map, and far less to send and draw.
LINE_TOLERANCE_DEGREES = 0.003


class PlaceSerializer(serializers.Serializer):
    id = serializers.CharField(max_length=200)
    name = serializers.CharField(max_length=300)
    position = serializers.ListField(child=serializers.FloatField(), min_length=2, max_length=2)

    def validate_position(self, value: list[float]) -> list[float]:
        lon, lat = value
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            raise serializers.ValidationError("Choose a valid place.")
        return value


class DepartureSerializer(serializers.Serializer):
    """What every forecast depends on."""

    departure_at = serializers.DateTimeField()
    load_weight_lb = serializers.IntegerField(min_value=1, max_value=MAX_LOAD_LB)

    def validate_departure_at(self, value: Any) -> Any:  # noqa: ANN401
        now = timezone.now()
        # A little slack for the time between filling in the form and sending it.
        if value < now - timedelta(minutes=15):
            raise serializers.ValidationError("Choose a departure time in the future.")
        if value > now + timedelta(days=MAX_DAYS_AHEAD, hours=1):
            raise serializers.ValidationError(
                f"Forecasts only cover departures in the next {MAX_DAYS_AHEAD} days."
            )
        return value


class TripRequestSerializer(DepartureSerializer):
    origin = PlaceSerializer()
    destination = PlaceSerializer()
    interval_miles = serializers.ChoiceField(choices=INTERVAL_CHOICES)

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        if attrs["origin"]["position"] == attrs["destination"]["position"]:
            raise serializers.ValidationError("Choose two different places.")
        return attrs

    def to_trip(self) -> TripRequest:
        data = self.validated_data
        return TripRequest(
            origin=_coordinate(data["origin"]["position"]),
            destination=_coordinate(data["destination"]["position"]),
            departure_at=data["departure_at"],
            load_weight_lb=data["load_weight_lb"],
            interval_miles=data["interval_miles"],
        )


class CorridorRequestSerializer(DepartureSerializer):
    hours = serializers.IntegerField(min_value=MIN_HOURS, max_value=MAX_HOURS)
    positions = serializers.ListField(
        child=serializers.ListField(child=serializers.FloatField(), min_length=2, max_length=2),
        min_length=2,
        max_length=MAX_CORRIDOR_POSITIONS,
    )

    def validate_positions(self, value: list[list[float]]) -> list[Coordinate]:
        if not all(-180 <= lon <= -50 and 10 <= lat <= 75 for lon, lat in value):
            raise serializers.ValidationError("Every position must be in North America.")
        return [_coordinate(position) for position in value]


def place_to_json(place: Place) -> dict[str, Any]:
    return {"id": place.id, "name": place.name, "position": _lon_lat(place.position)}


def plan_to_json(plan: TripPlan, origin: dict, destination: dict) -> dict[str, Any]:
    routes = [
        _route_to_json(f"route-{index + 1}", route) for index, route in enumerate(plan.routes)
    ]
    return {
        "origin": origin,
        "destination": destination,
        "recommended_route_id": routes[0]["id"] if plan.has_recommendation else None,
        "recommendation_reason": plan.reason,
        "routes_incomplete": not plan.is_complete,
        "routes": routes,
    }


def corridor_to_json(corridor: CorridorWeather) -> dict[str, Any]:
    """Weather is sent as one list per hour, in the order of `cells`, to keep it small."""
    grid, hours = corridor.grid, corridor.hours
    return {
        "grid": {
            "south_west": [grid.south_west.lon, grid.south_west.lat],
            "lon_step": grid.lon_step,
            "lat_step": grid.lat_step,
            "columns": grid.columns,
            "rows": grid.rows,
            "reach_miles": grid.reach_miles,
            "cells": grid.cells,
        },
        "wind_mph": [[round(item.wind_mph, 1) for item in hour.weather] for hour in hours],
        "rain_in_per_hr": [
            [round(item.rain_in_per_hr, 3) for item in hour.weather] for hour in hours
        ],
        "snow_in_per_hr": [
            [round(item.snow_in_per_hr, 2) for item in hour.weather] for hour in hours
        ],
        "risk_rank": [[int(risk) for risk in hour.risk] for hour in hours],
    }


def _route_to_json(route_id: str, planned: PlannedRoute) -> dict[str, Any]:
    route, checkpoints = planned.route, planned.checkpoints
    return {
        "id": route_id,
        "name": planned.name,
        "distance_miles": round(route.distance_miles, 1),
        "duration_seconds": round(route.duration_seconds),
        "arrival_at": checkpoints[-1].stop.eta.isoformat(),
        "worst_risk": _risk_name(max(checkpoint.risk for checkpoint in checkpoints)),
        "miles_by_risk": {
            _risk_name(risk): round(miles, 1) for risk, miles in planned.score.miles_by_risk.items()
        },
        "geometry": [_lon_lat(point) for point in simplify(route.geometry, LINE_TOLERANCE_DEGREES)],
        "checkpoints": [_checkpoint_to_json(checkpoint) for checkpoint in checkpoints],
    }


def _checkpoint_to_json(checkpoint: Checkpoint) -> dict[str, Any]:
    stop, weather = checkpoint.stop, checkpoint.weather
    return {
        "mile": round(stop.mile, 1),
        "position": _lon_lat(stop.position),
        "eta": stop.eta.isoformat(),
        "wind_mph": round(weather.wind_mph, 1),
        "gust_mph": round(weather.gust_mph, 1),
        "rain_in_per_hr": round(weather.rain_in_per_hr, 3),
        "snow_in_per_hr": round(weather.snow_in_per_hr, 2),
        "risk": _risk_name(checkpoint.risk),
    }


def _risk_name(risk: RiskLevel) -> str:
    return risk.name.lower()


def _lon_lat(point: Coordinate) -> list[float]:
    return [round(point.lon, 5), round(point.lat, 5)]


def _coordinate(position: list[float]) -> Coordinate:
    return Coordinate(lat=position[1], lon=position[0])
