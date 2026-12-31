"""Hourly forecasts from Open-Meteo for many points at once."""

from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime
from itertools import batched
from typing import Any

from routing.domain.models import Coordinate, HourlyWeather

from .http import bad_response, request_json

SERVICE = "Open-Meteo"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
HOURLY_FIELDS = ("wind_speed_10m", "wind_gusts_10m", "rain", "showers", "snowfall")
FORECAST_DAYS = 16
POINTS_PER_REQUEST = 100
PARALLEL_REQUESTS = 4


def fetch_hourly_forecasts(
    points: Sequence[Coordinate], start: date, end: date
) -> list[tuple[HourlyWeather, ...]]:
    """One hourly series per point, in the same order, covering `start` to `end` in UTC."""
    batches = list(batched(points, POINTS_PER_REQUEST))
    with ThreadPoolExecutor(PARALLEL_REQUESTS) as pool:
        results = pool.map(lambda batch: _fetch_batch(batch, start, end), batches)
        return [series for batch in results for series in batch]


def _fetch_batch(
    points: Sequence[Coordinate], start: date, end: date
) -> list[tuple[HourlyWeather, ...]]:
    status, body = request_json(
        SERVICE,
        "GET",
        FORECAST_URL,
        params={
            "latitude": ",".join(f"{point.lat:.5f}" for point in points),
            "longitude": ",".join(f"{point.lon:.5f}" for point in points),
            "hourly": ",".join(HOURLY_FIELDS),
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "timeformat": "unixtime",
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
        },
    )
    if status != 200:
        raise bad_response(SERVICE)

    # A single point comes back as an object, several points as a list.
    locations = body if isinstance(body, list) else [body]
    if len(locations) != len(points):
        raise bad_response(SERVICE)
    return [_parse_series(location) for location in locations]


def _parse_series(location: Any) -> tuple[HourlyWeather, ...]:  # noqa: ANN401
    try:
        hourly = location["hourly"]
        columns = [hourly["time"], *(hourly[field] for field in HOURLY_FIELDS)]
        return tuple(
            HourlyWeather(
                time=datetime.fromtimestamp(time, tz=UTC),
                wind_mph=float(wind),
                gust_mph=float(gust),
                rain_in_per_hr=float(rain) + float(showers),
                snow_in_per_hr=float(snow),
            )
            for time, wind, gust, rain, showers, snow in zip(*columns, strict=True)
        )
    except (KeyError, TypeError, ValueError) as exc:
        raise bad_response(SERVICE) from exc
