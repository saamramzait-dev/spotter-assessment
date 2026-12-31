"""Forecasts for many places, requesting only what isn't cached."""

from collections.abc import Iterable, Sequence
from datetime import UTC, datetime, timedelta

from django.core.cache import cache
from django.utils import timezone

from .clients import open_meteo
from .clients.errors import UpstreamError, UpstreamErrorCode
from .domain.checkpoints import ForecastGapError, weather_at
from .domain.models import Coordinate, HourlyWeather

CACHE_SECONDS = 15 * 60


def fetch_forecasts(
    points: Iterable[Coordinate], first: datetime, last: datetime
) -> dict[Coordinate, tuple[HourlyWeather, ...]]:
    """The hourly forecast at every point, covering `first` to `last`."""
    start = first.astimezone(UTC).date()
    last_day = timezone.now().date() + timedelta(days=open_meteo.FORECAST_DAYS - 1)
    # One extra day, so a moment just before midnight still has a next hour.
    end = min(last.astimezone(UTC).date() + timedelta(days=1), last_day)

    keys = {f"weather:{point.lat}:{point.lon}:{start}:{end}": point for point in set(points)}
    cached = cache.get_many(keys)
    missing = [key for key in keys if key not in cached]
    if missing:
        series = open_meteo.fetch_hourly_forecasts([keys[key] for key in missing], start, end)
        fetched = dict(zip(missing, series, strict=True))
        cache.set_many(fetched, CACHE_SECONDS)
        cached |= fetched
    return {keys[key]: series for key, series in cached.items()}


def forecast_at(hours: Sequence[HourlyWeather], moment: datetime) -> HourlyWeather:
    """The weather at `moment`, or an error the driver can act on."""
    try:
        return weather_at(hours, moment)
    except ForecastGapError as exc:
        raise UpstreamError(
            open_meteo.SERVICE,
            UpstreamErrorCode.NO_FORECAST,
            "The forecast doesn't reach the end of this trip. Choose an earlier departure.",
        ) from exc
