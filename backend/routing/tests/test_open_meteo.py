from datetime import UTC, date, datetime
from typing import Any

import httpx
import pytest
import respx

from routing.clients.errors import UpstreamError, UpstreamErrorCode
from routing.clients.open_meteo import FORECAST_URL, fetch_hourly_forecasts
from routing.domain.models import Coordinate

DAYS = (date(2026, 12, 30), date(2026, 12, 31))
POINTS = [Coordinate(lat=39.7, lon=-105.0), Coordinate(lat=41.1, lon=-104.8)]


def location(wind: float | None) -> dict[str, Any]:
    return {
        "hourly": {
            "time": [1798588800],
            "wind_speed_10m": [wind],
            "wind_gusts_10m": [30.0],
            "rain": [0.1],
            "showers": [0.05],
            "snowfall": [0.4],
        }
    }


@respx.mock
def test_returns_one_series_per_point_in_order() -> None:
    call = respx.get(FORECAST_URL).respond(json=[location(10.0), location(20.0)])

    first, second = fetch_hourly_forecasts(POINTS, *DAYS)

    params = call.calls.last.request.url.params
    assert params["latitude"] == "39.70000,41.10000"
    assert params["wind_speed_unit"] == "mph"
    assert params["precipitation_unit"] == "inch"
    assert (params["start_date"], params["end_date"]) == ("2026-12-30", "2026-12-31")
    assert (first[0].wind_mph, second[0].wind_mph) == (10.0, 20.0)
    assert first[0].time == datetime(2026, 12, 30, tzinfo=UTC)


@respx.mock
def test_rain_includes_showers_but_not_snow() -> None:
    respx.get(FORECAST_URL).respond(json=location(10.0))

    [series] = fetch_hourly_forecasts(POINTS[:1], *DAYS)

    assert series[0].rain_in_per_hr == pytest.approx(0.15)
    assert series[0].snow_in_per_hr == 0.4


@pytest.mark.parametrize("body", [[location(10.0)], [location(None), location(10.0)], [{}, {}]])
@respx.mock
def test_incomplete_forecasts_are_rejected(body: list[dict[str, Any]]) -> None:
    respx.get(FORECAST_URL).respond(json=body)

    with pytest.raises(UpstreamError) as caught:
        fetch_hourly_forecasts(POINTS, *DAYS)

    assert caught.value.code == UpstreamErrorCode.BAD_RESPONSE


@respx.mock
def test_many_points_are_split_into_batches_and_keep_their_order() -> None:
    def answer(request: httpx.Request) -> httpx.Response:
        latitudes = request.url.params["latitude"].split(",")
        return httpx.Response(200, json=[location(float(lat)) for lat in latitudes])

    call = respx.get(FORECAST_URL).mock(side_effect=answer)
    points = [Coordinate(lat=index / 10, lon=-100) for index in range(250)]

    forecasts = fetch_hourly_forecasts(points, *DAYS)

    assert call.call_count == 3
    assert [series[0].wind_mph for series in forecasts] == [point.lat for point in points]
