import pytest

from routing.domain.models import RiskLevel
from routing.domain.risk import classify, classify_rain, classify_snow, classify_wind
from routing.tests.builders import weather

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = RiskLevel
LIGHT_LOAD = 20_000


@pytest.mark.parametrize(
    ("mph", "expected"),
    [
        (0, LOW),
        (24.9, LOW),
        (25, MODERATE),
        (34.9, MODERATE),
        (35, HIGH),
        (44.9, HIGH),
        (45, SEVERE),
        (54.9, SEVERE),
        (55, NO_TRAVEL),
        (90, NO_TRAVEL),
    ],
)
def test_wind_bands(mph: float, expected: RiskLevel) -> None:
    assert classify_wind(mph, LIGHT_LOAD) == expected


@pytest.mark.parametrize(
    ("inches", "expected"),
    [
        (0, LOW),
        (0.099, LOW),
        (0.10, MODERATE),
        (0.249, MODERATE),
        (0.25, HIGH),
        (0.499, HIGH),
        (0.50, SEVERE),
        (1.00, SEVERE),
        (1.001, NO_TRAVEL),
    ],
)
def test_rain_bands(inches: float, expected: RiskLevel) -> None:
    assert classify_rain(inches) == expected


@pytest.mark.parametrize(
    ("inches", "expected"),
    [
        (0, LOW),
        (0.49, LOW),
        (0.5, MODERATE),
        (0.99, MODERATE),
        (1.0, HIGH),
        (1.99, HIGH),
        (2.0, SEVERE),
        (3.0, SEVERE),
        (3.01, NO_TRAVEL),
    ],
)
def test_snow_bands(inches: float, expected: RiskLevel) -> None:
    assert classify_snow(inches) == expected


@pytest.mark.parametrize(
    ("mph", "load", "expected"),
    [
        # 45-54 mph with more than 30,000 lb: No Travel.
        (45, 30_000, SEVERE),
        (45, 30_001, NO_TRAVEL),
        (54.9, 30_001, NO_TRAVEL),
        (44.9, 30_001, HIGH),
        # 35-44 mph with more than 40,000 lb: Severe.
        (35, 40_000, HIGH),
        (35, 40_001, SEVERE),
        (44.9, 40_001, SEVERE),
        (34.9, 40_001, MODERATE),
        # 55 mph and over: No Travel for any load.
        (55, 1, NO_TRAVEL),
    ],
)
def test_load_rules(mph: float, load: int, expected: RiskLevel) -> None:
    assert classify_wind(mph, load) == expected


def test_worst_condition_decides() -> None:
    assert classify(weather(wind=26, rain=0.3, snow=0.1), LIGHT_LOAD) == HIGH
    assert classify(weather(wind=26, rain=0.0, snow=3.5), LIGHT_LOAD) == NO_TRAVEL


def test_gusts_do_not_change_the_risk() -> None:
    assert classify(weather(wind=20, gust=70), LIGHT_LOAD) == LOW
