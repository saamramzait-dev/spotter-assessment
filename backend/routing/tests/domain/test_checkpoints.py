from datetime import timedelta

import pytest

from routing.domain.checkpoints import ForecastGapError, build_stops, weather_at
from routing.domain.models import Coordinate, TruckRoute
from routing.tests.builders import NOON, route, weather

HOUR = timedelta(hours=1)


@pytest.mark.parametrize(
    ("length", "interval", "expected"),
    [
        (100, 25, [0, 25, 50, 75, 100]),
        (110, 50, [0, 50, 100, 110]),
        (30, 10, [0, 10, 20, 30]),
        (8, 50, [0, 8]),
        # A last stretch under a mile is merged into the destination.
        (100.4, 50, [0, 50, 100.4]),
        (0.4, 10, [0, 0.4]),
    ],
)
def test_spacing(length: float, interval: int, expected: list[float]) -> None:
    stops = build_stops(route((0, 0), (1, 0), miles=length), interval, NOON)

    assert [stop.mile for stop in stops] == pytest.approx(expected)


def test_etas_follow_the_speed_of_each_stretch() -> None:
    slow_then_fast = TruckRoute(
        geometry=(Coordinate(0, 0), Coordinate(1, 0), Coordinate(2, 0)),
        miles=(0, 50, 100),
        seconds=(0, 2 * 3600, 3 * 3600),
        miles_by_road={},
    )

    stops = build_stops(slow_then_fast, 25, NOON)

    hours = [(stop.eta - NOON) / HOUR for stop in stops]
    assert hours == pytest.approx([0, 1, 2, 2.5, 3])
    assert stops[1].position == Coordinate(0.5, 0)


def test_wind_is_interpolated_and_rain_and_snow_use_the_containing_hour() -> None:
    hours = [
        weather(wind=10, gust=20, rain=0.9, snow=9, time=NOON),
        weather(wind=30, gust=40, rain=0.2, snow=1, time=NOON + HOUR),
    ]

    found = weather_at(hours, NOON + HOUR / 4)

    assert (found.wind_mph, found.gust_mph) == (15, 25)
    assert (found.rain_in_per_hr, found.snow_in_per_hr) == (0.2, 1)


def test_exact_hours_use_that_hour() -> None:
    hours = [weather(wind=10, time=NOON), weather(wind=30, time=NOON + HOUR)]

    assert weather_at(hours, NOON).wind_mph == 10
    assert weather_at(hours, NOON + HOUR).wind_mph == 30


@pytest.mark.parametrize("offset", [-HOUR, 2 * HOUR])
def test_times_outside_the_forecast_are_rejected(offset: timedelta) -> None:
    with pytest.raises(ForecastGapError):
        weather_at([weather(time=NOON), weather(time=NOON + HOUR)], NOON + offset)
