import pytest

from routing.domain.models import RiskLevel
from routing.domain.ranking import RouteScore, recommend, score_route
from routing.tests.builders import checkpoints

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = RiskLevel


def score(hours: float = 10, **miles: float) -> RouteScore:
    by_risk = {risk: miles.get(risk.name.lower(), 0.0) for risk in RiskLevel}
    by_risk[LOW] = miles.get("low", 500 - sum(by_risk.values()))
    return RouteScore(by_risk, hours * 3600)


def test_each_checkpoint_covers_half_the_road_to_its_neighbours() -> None:
    result = score_route(checkpoints([LOW, HIGH, HIGH, LOW], spacing=10), 3600)

    assert result.miles_by_risk[LOW] == 10
    assert result.miles_by_risk[HIGH] == 20
    assert sum(result.miles_by_risk.values()) == 30
    assert result.average_risk == pytest.approx(4 / 3)


@pytest.mark.parametrize(
    ("better", "worse", "reason"),
    [
        (score(severe=5, high=200, hours=20), score(severe=50, hours=8), "Fewest Severe miles: 5"),
        (score(high=5, moderate=400, hours=20), score(high=50, hours=8), "Fewest High miles: 5"),
        (score(moderate=20, hours=20), score(moderate=90, hours=8), "Lowest average"),
        (score(moderate=20, hours=8), score(moderate=20, hours=9), "shorter drive"),
    ],
)
def test_preferences_apply_in_the_order_of_the_brief(
    better: RouteScore, worse: RouteScore, reason: str
) -> None:
    result = recommend([worse, better])

    assert result.recommended == 1
    assert reason in result.reason


def test_a_route_with_no_travel_is_never_recommended() -> None:
    result = recommend([score(no_travel=1, hours=5), score(severe=300, hours=30)])

    assert result.recommended == 1
    assert result.reason == "The only route without No Travel conditions."


def test_even_a_sliver_of_no_travel_rules_a_route_out() -> None:
    result = recommend([score(no_travel=0.2, hours=5), score(severe=300, hours=30)])

    assert result.recommended == 1


def test_nothing_is_recommended_when_every_route_has_no_travel() -> None:
    result = recommend([score(no_travel=80), score(no_travel=20)])

    assert result.recommended is None
    assert result.order == [1, 0]


def test_single_route() -> None:
    result = recommend([score()])

    assert result.recommended == 0
    assert result.reason == "The only suitable truck route found."
