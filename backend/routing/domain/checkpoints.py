"""Where the truck is checked, when it gets there, and the weather at that moment."""

from bisect import bisect_left
from collections.abc import Sequence
from datetime import datetime, timedelta

from .geometry import interpolate
from .models import HourlyWeather, Stop, TruckRoute

# A checkpoint this close to the destination would only repeat it.
SHORTEST_LAST_STRETCH_MILES = 1.0


class ForecastGapError(Exception):
    """The forecast does not cover the requested moment."""


def build_stops(route: TruckRoute, interval_miles: int, departure: datetime) -> list[Stop]:
    """The start, every `interval_miles`, and the destination."""
    total = route.distance_miles
    count = int(total // interval_miles) + 1
    miles = [float(index * interval_miles) for index in range(count)]
    if len(miles) > 1 and total - miles[-1] < SHORTEST_LAST_STRETCH_MILES:
        miles.pop()
    return [_stop_at(route, mile, departure) for mile in [*miles, total]]


def _stop_at(route: TruckRoute, mile: float, departure: datetime) -> Stop:
    end = min(max(bisect_left(route.miles, mile), 1), len(route.miles) - 1)
    start = end - 1
    length = route.miles[end] - route.miles[start]
    ratio = (mile - route.miles[start]) / length if length else 0.0
    seconds = route.seconds[start] + (route.seconds[end] - route.seconds[start]) * ratio
    return Stop(
        mile=mile,
        position=interpolate(route.geometry[start], route.geometry[end], ratio),
        eta=departure + timedelta(seconds=seconds),
    )


def weather_at(hours: Sequence[HourlyWeather], moment: datetime) -> HourlyWeather:
    """Wind interpolated between hours; rain and snow from the hour that contains `moment`."""
    end = bisect_left(hours, moment, key=lambda hour: hour.time)
    if end == len(hours) or (end == 0 and hours[0].time != moment):
        raise ForecastGapError
    after = hours[end]
    if after.time == moment:
        return after
    before = hours[end - 1]
    ratio = (moment - before.time) / (after.time - before.time)
    return HourlyWeather(
        time=moment,
        wind_mph=before.wind_mph + (after.wind_mph - before.wind_mph) * ratio,
        gust_mph=before.gust_mph + (after.gust_mph - before.gust_mph) * ratio,
        rain_in_per_hr=after.rain_in_per_hr,
        snow_in_per_hr=after.snow_in_per_hr,
    )
