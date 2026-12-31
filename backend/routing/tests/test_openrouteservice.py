import json
from typing import Any

import httpx
import pytest
import respx

from routing.clients.errors import UpstreamError, UpstreamErrorCode
from routing.clients.openrouteservice import DIRECTIONS_URL, fetch_truck_routes
from routing.domain.models import Coordinate, TruckRoute

START = Coordinate(lat=39.0, lon=-105.0)
END = Coordinate(lat=41.0, lon=-105.0)
METERS_PER_MILE = 1609.344


def step(start: int, end: int, miles: float, hours: float, name: str = "-") -> dict[str, Any]:
    return {
        "way_points": [start, end],
        "distance": miles * METERS_PER_MILE,
        "duration": hours * 3600,
        "name": name,
    }


ROUTE_BODY = {
    "features": [
        {
            "geometry": {"coordinates": [[-105, 39], [-105, 39.5], [-105, 40], [-105, 41]]},
            "properties": {
                "segments": [
                    {"steps": [step(0, 2, 60, 2, "I 25"), step(2, 2, 0, 0)]},
                    {"steps": [step(2, 3, 80, 1, "I 25"), step(3, 3, 0, 0)]},
                ]
            },
        }
    ]
}


def fetch() -> list[TruckRoute]:
    return fetch_truck_routes([START, END], gross_weight_lb=80_000, api_key="secret")


@respx.mock
def test_requests_a_truck_route_with_weight_in_tonnes() -> None:
    call = respx.post(DIRECTIONS_URL).respond(json=ROUTE_BODY)

    fetch()

    request = call.calls.last.request
    sent = json.loads(request.content)
    assert request.headers["Authorization"] == "secret"
    assert sent["coordinates"] == [[-105.0, 39.0], [-105.0, 41.0]]
    assert sent["options"]["vehicle_type"] == "hgv"
    assert sent["options"]["profile_params"]["restrictions"]["weight"] == 36.29
    assert "alternative_routes" not in sent


@respx.mock
def test_distance_and_time_build_up_step_by_step() -> None:
    respx.post(DIRECTIONS_URL).respond(json=ROUTE_BODY)

    [route] = fetch()

    assert route.miles == pytest.approx((0, 30, 60, 140))
    assert route.seconds == pytest.approx((0, 3600, 7200, 10800))
    assert route.miles_by_road == {"I 25": pytest.approx(140)}


@pytest.mark.parametrize(
    ("response", "expected"),
    [
        (httpx.Response(401, json={"error": "denied"}), UpstreamErrorCode.BAD_KEY),
        (httpx.Response(429, json={}), UpstreamErrorCode.RATE_LIMITED),
        (httpx.Response(404, json={"error": {"code": 2010}}), UpstreamErrorCode.NO_ROUTE),
        (httpx.Response(400, json={"error": {"code": 2004}}), UpstreamErrorCode.NO_ROUTE),
        (httpx.Response(500, json={"error": "oops"}), UpstreamErrorCode.BAD_RESPONSE),
        (httpx.Response(200, json={"features": []}), UpstreamErrorCode.BAD_RESPONSE),
        (httpx.Response(200, json={"features": [{}]}), UpstreamErrorCode.BAD_RESPONSE),
        (httpx.Response(200, text="<html>"), UpstreamErrorCode.BAD_RESPONSE),
    ],
)
@respx.mock
def test_failed_responses_become_clear_errors(
    response: httpx.Response, expected: UpstreamErrorCode
) -> None:
    respx.post(DIRECTIONS_URL).mock(return_value=response)

    with pytest.raises(UpstreamError) as caught:
        fetch()

    assert caught.value.code == expected


@respx.mock
def test_timeout_becomes_a_clear_error() -> None:
    respx.post(DIRECTIONS_URL).mock(side_effect=httpx.ReadTimeout("slow"))

    with pytest.raises(UpstreamError) as caught:
        fetch()

    assert caught.value.code == UpstreamErrorCode.TIMEOUT
