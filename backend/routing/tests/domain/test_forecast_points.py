from routing.domain.forecast_points import assign_forecast_points
from routing.domain.geometry import distance_miles
from routing.domain.models import Coordinate
from routing.tests.builders import MILES_PER_DEGREE_LAT

EVERY_TEN_MILES = [Coordinate(20 + index * 10 / MILES_PER_DEGREE_LAT, -100) for index in range(200)]


def test_every_checkpoint_has_its_own_point_within_the_limit() -> None:
    assigned = assign_forecast_points(EVERY_TEN_MILES, max_points=200)

    assert len(set(assigned.values())) == 200
    assert all(distance_miles(place, point) < 1 for place, point in assigned.items())


def test_neighbours_share_points_only_as_far_as_needed() -> None:
    assigned = assign_forecast_points(EVERY_TEN_MILES, max_points=120)

    assert len(set(assigned.values())) <= 120
    assert all(distance_miles(place, point) <= 11 for place, point in assigned.items())
