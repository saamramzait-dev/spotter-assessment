"""The endpoints end to end, with the third-party services mocked."""

import json
import math
from collections.abc import Iterator
from datetime import timedelta
from typing import Any

import httpx
import pytest
import respx
from django.core.cache import cache
from django.test import Client
from django.utils import timezone

from routing.clients.open_meteo import FORECAST_URL
from routing.clients.openrouteservice import DIRECTIONS_URL
from routing.clients.places import AUTOCOMPLETE_URL

PLAN_URL = "/api/trips/plan/"


@pytest.fixture(autouse=True)
def _fresh_cache() -> Iterator[None]:
    cache.clear()
    yield
    cache.clear()


def trip(**changes: Any) -> dict[str, Any]:  # noqa: ANN401
    return {
        "origin": {"id": "a", "name": "Westville", "position": [-105.0, 40.0]},
        "destination": {"id": "b", "name": "Eastville", "position": [-100.0, 40.0]},
        "departure_at": (timezone.now() + timedelta(hours=2)).isoformat(),
        "load_weight_lb": 42_000,
        "interval_miles": 50,
        **changes,
    }


def directions(request: httpx.Request) -> httpx.Response:
    """A straight line through the requested points at 50 mph."""
    points = json.loads(request.content)["coordinates"]
    miles = 270 + 40 * (len(points) - 2)
    step = {"way_points": [0, len(points) - 1], "distance": miles * 1609.344}
    return httpx.Response(
        200,
        json={
            "features": [
                {
                    "geometry": {"coordinates": points},
                    "properties": {"segments": [{"steps": [step | {"duration": miles * 72}]}]},
                }
            ]
        },
    )


def forecast(wind_by_latitude: Any) -> Any:  # noqa: ANN401
    def answer(request: httpx.Request) -> httpx.Response:
        params = request.url.params
        first = int(timezone.now().timestamp()) // 86400 * 86400
        hours = [first + index * 3600 for index in range(96)]
        zeros = [0.0] * 96
        return httpx.Response(
            200,
            json=[
                {
                    "hourly": {
                        "time": hours,
                        "wind_speed_10m": [wind_by_latitude(float(lat))] * 96,
                        "wind_gusts_10m": [60.0] * 96,
                        "rain": zeros,
                        "showers": zeros,
                        "snowfall": zeros,
                    }
                }
                for lat in params["latitude"].split(",")
            ],
        )

    return answer


def post(client: Client, body: dict[str, Any]) -> Any:  # noqa: ANN401
    return client.post(PLAN_URL, json.dumps(body), content_type="application/json")


@respx.mock
def test_recommends_the_calm_route_over_the_windy_direct_one(client: Client) -> None:
    respx.post(DIRECTIONS_URL).mock(side_effect=directions)
    respx.get(FORECAST_URL).mock(side_effect=forecast(lambda lat: 40 if abs(lat - 40) < 0.2 else 5))

    response = post(client, trip())

    assert response.status_code == 200
    plan = response.json()
    best = plan["routes"][0]
    direct = max(plan["routes"], key=lambda option: option["miles_by_risk"]["severe"])
    assert len(plan["routes"]) == 3
    assert plan["recommended_route_id"] == best["id"]
    # The runner-up is just as calm, so the shorter drive decides between them.
    assert "shorter drive" in plan["recommendation_reason"]
    assert best["miles_by_risk"]["severe"] < direct["miles_by_risk"]["severe"]
    # 40 mph with 42,000 lb is Severe, not High.
    assert direct["miles_by_risk"]["severe"] == pytest.approx(direct["distance_miles"], abs=0.5)
    assert best["distance_miles"] > direct["distance_miles"]
    assert best["checkpoints"][-1]["eta"] == best["arrival_at"]
    assert plan["origin"]["name"] == "Westville"


@respx.mock
def test_no_recommendation_when_every_route_is_blocked(client: Client) -> None:
    respx.post(DIRECTIONS_URL).mock(side_effect=directions)
    respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 56))

    plan = post(client, trip()).json()

    assert plan["recommended_route_id"] is None
    assert {option["worst_risk"] for option in plan["routes"]} == {"no_travel"}


@respx.mock
def test_still_answers_when_only_the_direct_route_works(client: Client) -> None:
    def direct_only(request: httpx.Request) -> httpx.Response:
        if len(json.loads(request.content)["coordinates"]) > 2:
            return httpx.Response(404, json={"error": {"code": 2009}})
        return directions(request)

    respx.post(DIRECTIONS_URL).mock(side_effect=direct_only)
    respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 5))

    plan = post(client, trip()).json()

    assert [option["name"] for option in plan["routes"]] == ["Most direct route"]
    # Nowhere to drive is an answer, not a busy service.
    assert plan["routes_incomplete"] is False


@respx.mock
def test_a_busy_service_is_reported_and_the_next_try_can_succeed(client: Client) -> None:
    is_busy = True

    def busy_after_the_direct_route(request: httpx.Request) -> httpx.Response:
        if is_busy and len(json.loads(request.content)["coordinates"]) > 2:
            return httpx.Response(429, json={})
        return directions(request)

    respx.post(DIRECTIONS_URL).mock(side_effect=busy_after_the_direct_route)
    respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 5))
    body = trip()

    first = post(client, body).json()
    is_busy = False
    second = post(client, body).json()

    assert (len(first["routes"]), first["routes_incomplete"]) == (1, True)
    assert (len(second["routes"]), second["routes_incomplete"]) == (3, False)


@respx.mock
def test_finds_ways_around_the_direct_road_when_no_city_works(client: Client) -> None:
    def only_detours(request: httpx.Request) -> httpx.Response:
        """Roads through cities don't exist here, but each avoided box has a way around it."""
        body = json.loads(request.content)
        points = body["coordinates"]
        if "avoid_polygons" in body["options"]:
            detours.append(points)
            side = 0.6 if len(detours) % 2 else -0.6
            around = [(points[0][0] + points[1][0]) / 2, 40 + side]
            known.append(around)
            body["coordinates"] = [points[0], around, points[1]]
        elif len(points) > 2 and not any(math.dist(points[1], around) < 0.01 for around in known):
            return httpx.Response(404, json={"error": {"code": 2009}})
        return directions(httpx.Request("POST", DIRECTIONS_URL, json=body))

    detours: list[Any] = []
    known: list[list[float]] = []
    respx.post(DIRECTIONS_URL).mock(side_effect=only_detours)
    respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 5))

    plan = post(client, trip()).json()

    assert detours
    assert len(plan["routes"]) == 3
    assert plan["routes_incomplete"] is False


@respx.mock
def test_stops_requesting_once_there_are_three_routes(client: Client) -> None:
    routing = respx.post(DIRECTIONS_URL).mock(side_effect=directions)
    respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 5))

    assert len(post(client, trip()).json()["routes"]) == 3
    # The direct route and at most five cities.
    assert routing.call_count <= 6


@respx.mock
def test_changing_only_the_load_reuses_the_forecast(client: Client) -> None:
    respx.post(DIRECTIONS_URL).mock(side_effect=directions)
    weather = respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 40))
    body = trip()

    heavy = post(client, body).json()
    light = post(client, body | {"load_weight_lb": 20_000}).json()

    assert weather.call_count == 1
    assert heavy["routes"][0]["worst_risk"] == "severe"
    assert light["routes"][0]["worst_risk"] == "high"


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"load_weight_lb": 0}, "greater than or equal to 1"),
        ({"load_weight_lb": 80_001}, "less than or equal to 80000"),
        ({"interval_miles": 30}, "not a valid choice"),
        ({"departure_at": "2020-01-01T00:00:00Z"}, "in the future"),
        ({"departure_at": "2099-01-01T00:00:00Z"}, "next 12 days"),
        ({"destination": trip()["origin"]}, "two different places"),
        ({"origin": {"id": "a", "name": "A", "position": [500, 0]}}, "valid place"),
    ],
)
def test_bad_input_is_explained(client: Client, changes: dict[str, Any], message: str) -> None:
    response = post(client, trip(**changes))

    assert response.status_code == 400
    assert message in response.json()["error"]["message"]


@pytest.mark.parametrize(
    ("answer", "status", "code"),
    [
        (httpx.Response(404, json={"error": {"code": 2010}}), 422, "no_route"),
        (httpx.Response(429, json={}), 503, "rate_limited"),
        (httpx.ReadTimeout("slow"), 504, "timeout"),
    ],
)
@respx.mock
def test_routing_failures_are_reported(client: Client, answer: Any, status: int, code: str) -> None:  # noqa: ANN401
    respx.post(DIRECTIONS_URL).mock(side_effect=[answer])

    response = post(client, trip())

    assert response.status_code == status
    assert response.json()["error"]["code"] == code


@respx.mock
def test_weather_failure_is_reported(client: Client) -> None:
    respx.post(DIRECTIONS_URL).mock(side_effect=directions)
    respx.get(FORECAST_URL).respond(status_code=429, json={})

    response = post(client, trip())

    assert response.status_code == 503
    assert "Open-Meteo" in response.json()["error"]["message"]


@respx.mock
def test_one_visitor_cannot_use_up_the_quota(client: Client) -> None:
    statuses = [post(client, {}).status_code for _ in range(11)]

    assert statuses == [400] * 10 + [429]


@respx.mock
def test_place_search_returns_us_places_and_caches_them(client: Client) -> None:
    call = respx.get(AUTOCOMPLETE_URL).respond(
        json={
            "features": [
                {
                    "properties": {"gid": "x:1", "label": "Denver, CO, USA"},
                    "geometry": {"coordinates": [-104.99, 39.74]},
                }
            ]
        }
    )

    first = client.get("/api/places/", {"q": "Denver"})
    client.get("/api/places/", {"q": "  denver "})

    assert first.json() == {
        "places": [{"id": "x:1", "name": "Denver, CO", "position": [-104.99, 39.74]}]
    }
    assert call.call_count == 1
    assert call.calls.last.request.url.params["boundary.country"] == "US"


def test_short_searches_are_not_sent(client: Client) -> None:
    assert client.get("/api/places/", {"q": "de"}).json() == {"places": []}


def test_health(client: Client) -> None:
    assert client.get("/api/health/").json() == {"status": "ok"}


CORRIDOR_URL = "/api/weather/corridor/"


def corridor(**changes: Any) -> dict[str, Any]:  # noqa: ANN401
    return {
        "departure_at": (timezone.now() + timedelta(hours=2)).isoformat(),
        "load_weight_lb": 42_000,
        "hours": 48,
        "positions": [[-105.0, 40.0], [-104.5, 40.0], [-104.0, 40.0]],
        **changes,
    }


def post_corridor(client: Client, body: dict[str, Any]) -> Any:  # noqa: ANN401
    return client.post(CORRIDOR_URL, json.dumps(body), content_type="application/json")


@respx.mock
def test_corridor_weather_covers_48_hours_and_follows_the_load_rules(client: Client) -> None:
    weather = respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 40))
    body = corridor()

    heavy = post_corridor(client, body).json()
    light = post_corridor(client, body | {"load_weight_lb": 20_000}).json()

    points = len(heavy["grid"]["cells"])
    for name in ("wind_mph", "rain_in_per_hr", "snow_in_per_hr", "risk_rank"):
        assert len(heavy[name]) == 49
        assert {len(hour) for hour in heavy[name]} == {points}
    # 40 mph is Severe above 40,000 lb and High below it.
    assert {rank for hour in heavy["risk_rank"] for rank in hour} == {3}
    assert {rank for hour in light["risk_rank"] for rank in hour} == {2}
    # The second load reuses the forecast.
    assert weather.call_count == math.ceil(points / 100)


@respx.mock
def test_corridor_weather_starts_at_departure(client: Client) -> None:
    departure = timezone.now().replace(minute=30, second=0, microsecond=0) + timedelta(hours=3)

    def rising_wind(request: httpx.Request) -> httpx.Response:
        first = int(timezone.now().timestamp()) // 86400 * 86400
        hours = [first + index * 3600 for index in range(96)]
        wind = [(hour - departure.timestamp()) / 3600 for hour in hours]
        zeros = [0.0] * 96
        names = ("wind_gusts_10m", "rain", "showers", "snowfall")
        series = {"time": hours, "wind_speed_10m": wind, **dict.fromkeys(names, zeros)}
        count = len(request.url.params["latitude"].split(","))
        return httpx.Response(200, json=[{"hourly": series}] * count)

    respx.get(FORECAST_URL).mock(side_effect=rising_wind)

    wind = post_corridor(client, corridor(departure_at=departure.isoformat())).json()["wind_mph"]

    assert [hour[0] for hour in wind] == pytest.approx(list(range(49)))


@respx.mock
def test_corridor_weather_covers_a_drive_longer_than_48_hours(client: Client) -> None:
    respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 5))

    assert len(post_corridor(client, corridor(hours=54)).json()["risk_rank"]) == 55


@respx.mock
def test_corridor_weather_stops_where_the_forecast_ends(client: Client) -> None:
    # The mocked forecast covers 96 hours from midnight, so 96 hours from now is too far.
    respx.get(FORECAST_URL).mock(side_effect=forecast(lambda _: 5))
    departure = timezone.now() + timedelta(hours=2)
    midnight = departure.replace(hour=0, minute=0, second=0, microsecond=0)
    if departure.date() != timezone.now().date():
        midnight -= timedelta(days=1)
    available = int((midnight + timedelta(hours=95) - departure).total_seconds() // 3600)

    body = corridor(hours=96, departure_at=departure.isoformat())

    assert len(post_corridor(client, body).json()["risk_rank"]) == available + 1


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"hours": 47}, "greater than or equal to 48"),
        ({"hours": 97}, "less than or equal to 96"),
        ({"positions": [[-105, 40]]}, "at least 2"),
        ({"positions": [[-105, 40]] * 2001}, "no more than 2000"),
        ({"positions": [[-105, 40], [10, 50]]}, "North America"),
        ({"positions": [[-105, 40], ["x", 50]]}, "valid number"),
        ({"load_weight_lb": 0}, "greater than or equal to 1"),
        ({"departure_at": "2099-01-01T00:00:00Z"}, "next 12 days"),
    ],
)
def test_bad_corridor_input_is_explained(
    client: Client, changes: dict[str, Any], message: str
) -> None:
    response = post_corridor(client, corridor(**changes))

    assert response.status_code == 400
    assert message in response.json()["error"]["message"]


@respx.mock
def test_corridor_weather_failure_is_reported(client: Client) -> None:
    respx.get(FORECAST_URL).respond(status_code=429, json={})

    response = post_corridor(client, corridor())

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "rate_limited"
