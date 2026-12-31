from dataclasses import replace

import pytest

from routing.domain.alternatives import (
    Hub,
    choose_via_cities,
    detour_sections,
    farthest_from,
    select_routes,
    without_spur,
)
from routing.domain.geometry import distance_miles
from routing.domain.models import Coordinate
from routing.domain.naming import name_routes
from routing.tests.builders import route

# West to east along latitude 40, about 530 miles.
DIRECT = route((40, -105), (40, -100), (40, -95), miles=530, hours=9)
NORTH = route((40, -105), (42, -100), (40, -95), miles=600, hours=10)
SOUTH = route((40, -105), (38, -100), (40, -95), miles=610, hours=10.5)


def test_keeps_the_direct_route_and_two_different_ones() -> None:
    assert select_routes(DIRECT, [SOUTH, NORTH]) == [DIRECT, NORTH, SOUTH]


def test_never_more_than_three_and_prefers_quicker_ones() -> None:
    far_north = route((40, -105), (43.5, -100), (40, -95), miles=700, hours=12)

    assert select_routes(DIRECT, [far_north, SOUTH, NORTH]) == [DIRECT, NORTH, SOUTH]


def test_drops_a_repeat_of_the_same_road() -> None:
    nearly_direct = route((40, -105), (40.01, -100), (40, -95), miles=531, hours=9.1)

    assert select_routes(DIRECT, [nearly_direct]) == [DIRECT]


def test_drops_routes_that_take_too_long() -> None:
    slow = route((40, -105), (42, -100), (40, -95), miles=600, hours=14)

    assert select_routes(DIRECT, [slow]) == [DIRECT]


def test_drops_routes_that_double_back() -> None:
    spur = route((40, -105), (40, -100), (42, -100), (40, -100), (40, -95), miles=800, hours=11)

    assert select_routes(DIRECT, [spur]) == [DIRECT]


def test_via_cities_are_off_the_road_without_a_big_detour() -> None:
    hubs = [
        Hub("On the road", Coordinate(40.05, -100)),
        Hub("North", Coordinate(41.5, -100)),
        Hub("Next to North", Coordinate(41.6, -100.2)),
        Hub("South", Coordinate(38, -99)),
        Hub("Too far", Coordinate(47, -100)),
        Hub("Beside the start", Coordinate(40.5, -104.8)),
    ]

    assert [hub.name for hub in choose_via_cities(DIRECT, hubs)] == ["North", "South"]


def test_names_use_cities_the_other_routes_miss() -> None:
    hubs = [Hub("Northville", Coordinate(42, -100)), Hub("Start", Coordinate(40, -105))]

    assert name_routes([DIRECT, NORTH], hubs) == ["Most direct route", "Via Northville"]


def test_cuts_the_drive_out_to_a_point_and_back() -> None:
    # North route with a spur from (42, -100) up to (43, -100).
    spur = route(
        (40, -105), (42, -100), (42.5, -100), (43, -100), (42.5, -100), (42, -100), (40, -95)
    )

    path = without_spur(spur, Coordinate(43, -100))

    assert Coordinate(43, -100) not in path
    assert path[0] == Coordinate(40, -105)
    assert path[-1] == Coordinate(40, -95)
    assert farthest_from(path, DIRECT.geometry) == Coordinate(42, -100)


def test_leaves_a_route_without_a_spur_alone() -> None:
    path = without_spur(NORTH, Coordinate(42, -100))

    assert list(dict.fromkeys(path)) == list(NORTH.geometry)


def test_a_path_on_the_same_road_has_no_farthest_point() -> None:
    assert farthest_from(DIRECT.geometry, DIRECT.geometry) is None


@pytest.mark.parametrize("miles", [12, 182, 2800])
def test_detour_sections_stay_within_the_service_limit(miles: float) -> None:
    count = 400
    degrees = miles / 69.09
    road = route(*((30 + degrees * index / count, -100) for index in range(count + 1)), miles=miles)

    for section in detour_sections(road):
        south_west, north_east = section.avoid
        assert 0 < distance_miles(section.start, section.end) < 93
        assert section.start.lat < south_west.lat < north_east.lat < section.end.lat


def test_names_use_the_road_that_sets_a_route_apart() -> None:
    direct = replace(DIRECT, miles_by_road={"I 90": 275})
    north = replace(NORTH, miles_by_road={"I 90": 134, "SR 26": 61})
    south = replace(SOUTH, miles_by_road={"I 90": 134, "SR 24, Main Street": 34, "SR 26": 21})

    assert name_routes([direct, north, south], []) == [
        "Most direct route",
        "Via SR 26",
        "Via SR 24",
    ]
