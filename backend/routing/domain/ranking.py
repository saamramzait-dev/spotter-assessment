"""Route scores and the brief's order of preference."""

from collections.abc import Sequence
from dataclasses import dataclass

from .models import Checkpoint, RiskLevel


@dataclass(frozen=True, slots=True)
class RouteScore:
    miles_by_risk: dict[RiskLevel, float]
    duration_seconds: float

    @property
    def average_risk(self) -> float:
        """Mean risk level by mile, from 0 (all Low) to 4 (all No Travel)."""
        total = sum(self.miles_by_risk.values())
        return sum(risk * miles for risk, miles in self.miles_by_risk.items()) / total

    @property
    def is_travelable(self) -> bool:
        return self.miles_by_risk[RiskLevel.NO_TRAVEL] == 0

    @property
    def sort_key(self) -> tuple[float, ...]:
        # Rounded, so a difference too small to matter falls through to the next rule.
        return (
            round(self.miles_by_risk[RiskLevel.NO_TRAVEL]),
            round(self.miles_by_risk[RiskLevel.SEVERE]),
            round(self.miles_by_risk[RiskLevel.HIGH]),
            round(self.average_risk, 2),
            self.duration_seconds,
        )


@dataclass(frozen=True, slots=True)
class Recommendation:
    """Route indexes from best to worst, and why the first one wins."""

    order: list[int]
    recommended: int | None
    reason: str


def score_route(checkpoints: Sequence[Checkpoint], duration_seconds: float) -> RouteScore:
    """Each checkpoint speaks for the road up to halfway to its neighbours."""
    miles_by_risk = dict.fromkeys(RiskLevel, 0.0)
    for index, checkpoint in enumerate(checkpoints):
        start = checkpoints[max(index - 1, 0)].stop.mile
        end = checkpoints[min(index + 1, len(checkpoints) - 1)].stop.mile
        miles_by_risk[checkpoint.risk] += (end - start) / 2
    return RouteScore(miles_by_risk, duration_seconds)


def recommend(scores: Sequence[RouteScore]) -> Recommendation:
    # Travelable first: a No Travel stretch rules a route out however short it is.
    order = sorted(
        range(len(scores)),
        key=lambda index: (not scores[index].is_travelable, scores[index].sort_key),
    )
    best = scores[order[0]]
    if not best.is_travelable:
        return Recommendation(order, None, "Every route has No Travel conditions.")
    others = [scores[index] for index in order[1:] if scores[index].is_travelable]
    return Recommendation(order, order[0], _explain(best, others, len(scores)))


def _explain(best: RouteScore, others: Sequence[RouteScore], route_count: int) -> str:
    if route_count == 1:
        return "The only suitable truck route found."
    if not others:
        return "The only route without No Travel conditions."

    runner_up = others[0]
    _, severe, high, average, _ = best.sort_key
    _, next_severe, next_high, next_average, _ = runner_up.sort_key
    if severe != next_severe:
        return f"Fewest Severe miles: {severe}, against {next_severe} on the next best route."
    if high != next_high:
        return f"Fewest High miles: {high}, against {next_high} on the next best route."
    if average != next_average:
        return "Lowest average weather risk of the routes."
    return "Same weather risk as the next best route, with a shorter drive."
