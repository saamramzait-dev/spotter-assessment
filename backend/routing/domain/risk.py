"""The brief's risk table and load rules."""

from .models import HourlyWeather, RiskLevel

WIND_NO_TRAVEL_MPH = 55
WIND_SEVERE_MPH = 45
WIND_HIGH_MPH = 35
WIND_MODERATE_MPH = 25

# Above these loads the same wind counts one level higher.
NO_TRAVEL_LOAD_LB = 30_000
SEVERE_LOAD_LB = 40_000


def classify_wind(mph: float, load_weight_lb: float) -> RiskLevel:
    if mph >= WIND_NO_TRAVEL_MPH:
        return RiskLevel.NO_TRAVEL
    if mph >= WIND_SEVERE_MPH:
        return RiskLevel.NO_TRAVEL if load_weight_lb > NO_TRAVEL_LOAD_LB else RiskLevel.SEVERE
    if mph >= WIND_HIGH_MPH:
        return RiskLevel.SEVERE if load_weight_lb > SEVERE_LOAD_LB else RiskLevel.HIGH
    if mph >= WIND_MODERATE_MPH:
        return RiskLevel.MODERATE
    return RiskLevel.LOW


def classify_rain(inches_per_hour: float) -> RiskLevel:
    return _classify_rate(inches_per_hour, moderate=0.10, high=0.25, severe=0.50, severe_max=1.00)


def classify_snow(inches_per_hour: float) -> RiskLevel:
    return _classify_rate(inches_per_hour, moderate=0.5, high=1.0, severe=2.0, severe_max=3.0)


def classify(weather: HourlyWeather, load_weight_lb: float) -> RiskLevel:
    """A checkpoint is as risky as its worst condition."""
    return max(
        classify_wind(weather.wind_mph, load_weight_lb),
        classify_rain(weather.rain_in_per_hr),
        classify_snow(weather.snow_in_per_hr),
    )


def _classify_rate(
    value: float, *, moderate: float, high: float, severe: float, severe_max: float
) -> RiskLevel:
    # Shared limits belong to the higher level, but the brief says No Travel is *over* the maximum.
    if value > severe_max:
        return RiskLevel.NO_TRAVEL
    if value >= severe:
        return RiskLevel.SEVERE
    if value >= high:
        return RiskLevel.HIGH
    if value >= moderate:
        return RiskLevel.MODERATE
    return RiskLevel.LOW
