"""Truck directions from openrouteservice (driving-hgv profile)."""

from typing import Any

from routing.domain.geometry import distance_miles
from routing.domain.models import Coordinate, TruckRoute

from .errors import UpstreamError, UpstreamErrorCode
from .http import bad_response, request_json

SERVICE = "OpenRouteService"
DIRECTIONS_URL = "https://api.heigit.org/openrouteservice/v2/directions/driving-hgv/geojson"

LB_PER_TONNE = 2204.62262
METERS_PER_MILE = 1609.344

# openrouteservice codes: 2004 = too far apart, 2009 = no route between points,
# 2010 = no road near a point.
NO_ROUTE_CODES = {2004, 2009, 2010}


def fetch_truck_routes(
    waypoints: list[Coordinate],
    gross_weight_lb: float,
    api_key: str,
    *,
    with_alternatives: bool = False,
    avoid: tuple[Coordinate, Coordinate] | None = None,
) -> list[TruckRoute]:
    """Routes through the waypoints that honour road weight limits, best first.

    The service only accepts `with_alternatives` for trips under 100 km, and `avoid` (a box from its
    south-west to its north-east corner) under 150 km.
    """
    payload: dict[str, Any] = {
        "coordinates": [[point.lon, point.lat] for point in waypoints],
        # Snap each point to the nearest road, however far it is.
        "radiuses": [-1] * len(waypoints),
        "options": {
            "vehicle_type": "hgv",
            "profile_params": {
                "restrictions": {"weight": round(gross_weight_lb / LB_PER_TONNE, 2)}
            },
        },
    }
    if avoid:
        south_west, north_east = avoid
        west, south, east, north = south_west.lon, south_west.lat, north_east.lon, north_east.lat
        ring = [[west, south], [east, south], [east, north], [west, north], [west, south]]
        payload["options"]["avoid_polygons"] = {"type": "Polygon", "coordinates": [ring]}
    if with_alternatives:
        payload["alternative_routes"] = {
            "target_count": 3,
            "weight_factor": 1.8,
            "share_factor": 0.6,
        }
    status, body = request_json(
        SERVICE, "POST", DIRECTIONS_URL, headers={"Authorization": api_key}, json=payload
    )
    if status != 200:
        raise _error_from(body)
    try:
        routes = [_parse_route(feature) for feature in body["features"]]
    except (KeyError, IndexError, TypeError) as exc:
        raise bad_response(SERVICE) from exc
    if not routes:
        raise bad_response(SERVICE)
    return routes


def _error_from(body: Any) -> UpstreamError:  # noqa: ANN401
    error = body.get("error") if isinstance(body, dict) else None
    code = error.get("code") if isinstance(error, dict) else None
    if code in NO_ROUTE_CODES:
        return UpstreamError(
            SERVICE,
            UpstreamErrorCode.NO_ROUTE,
            "No truck route was found between these places.",
        )
    return bad_response(SERVICE)


def _parse_route(feature: dict[str, Any]) -> TruckRoute:
    geometry = tuple(
        Coordinate(lat=point[1], lon=point[0]) for point in feature["geometry"]["coordinates"]
    )
    miles = [0.0] * len(geometry)
    seconds = [0.0] * len(geometry)
    miles_by_road: dict[str, float] = {}

    for segment in feature["properties"]["segments"]:
        for step in segment["steps"]:
            start, end = step["way_points"]
            step_miles = step["distance"] / METERS_PER_MILE
            name = step.get("name", "-")
            if name != "-":
                miles_by_road[name] = miles_by_road.get(name, 0.0) + step_miles
            # Spread the step's distance and time over its vertices.
            lengths = [distance_miles(geometry[i], geometry[i + 1]) for i in range(start, end)]
            total = sum(lengths)
            for offset, length in enumerate(lengths):
                share = length / total if total else 1 / len(lengths)
                index = start + offset
                miles[index + 1] = miles[index] + step_miles * share
                seconds[index + 1] = seconds[index] + step["duration"] * share

    if len(geometry) < 2 or miles[-1] <= 0:
        raise IndexError("Route has no length")
    return TruckRoute(geometry, tuple(miles), tuple(seconds), miles_by_road)
