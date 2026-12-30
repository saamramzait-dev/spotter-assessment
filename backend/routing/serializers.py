"""Checks what comes in and shapes what goes out."""

from typing import Any

from .clients.places import Place
from .domain.models import Coordinate


def place_to_json(place: Place) -> dict[str, Any]:
    return {"id": place.id, "name": place.name, "position": _lon_lat(place.position)}


def _lon_lat(point: Coordinate) -> list[float]:
    return [round(point.lon, 5), round(point.lat, 5)]
