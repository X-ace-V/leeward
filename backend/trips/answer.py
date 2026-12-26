"""Says in words why the best route won, and which route is the safest and which the fastest.

Everything here compares routes with the rounded numbers of the ranking and with whole minutes, as the
page shows them. So no sentence claims a difference that the driver cannot see.
"""

from trips.risk import Cause, Risk
from trips.scoring import ranked_miles, risk_key, round_half_up


def can_travel(scores):
    """Takes the scores best first, as does everything below."""
    return scores[0].worst_risk != Risk.NO_TRAVEL


def explain(scores):
    """Why to take the first route, compared with the fastest one. Or why not to drive at all."""
    best, *others = scores
    if not can_travel(scores):
        routes = "Every route" if others else "The only route"
        return (
            f"{routes} goes through weather that is too dangerous for your truck and load. "
            "Try leaving at another time."
        )
    if not others:
        return "It is the only truck route we found."

    fastest = min(scores, key=_minutes)
    if _minutes(best) == _minutes(fastest):
        is_alone = all(_minutes(best) < _minutes(other) for other in others)
        speed = "the fastest" if is_alone else "as fast as any route"
        return f"It is {speed}, and {_compare_risk(best, others)}."
    extra_time = _format_minutes(_minutes(best) - _minutes(fastest))
    benefit = _describe_benefit(best, fastest)
    return f"It takes {extra_time} longer than Route {scores.index(fastest) + 1}, but {benefit}."


def badges(scores):
    """The badges of each route. A tie earns none, and neither does a trip nobody should drive."""
    if not can_travel(scores):
        return [[] for _ in scores]
    return [
        [
            name
            for name, measure in (("Safest", risk_key), ("Fastest", _minutes))
            if _is_lowest(measure, scores, i)
        ]
        for i in range(len(scores))
    ]


def _is_lowest(measure, scores, index):
    others = scores[:index] + scores[index + 1 :]
    return bool(others) and all(measure(scores[index]) < measure(other) for other in others)


def _compare_risk(best, others):
    if all(score.worst_risk == Risk.LOW for score in (best, *others)):
        return "the weather is fine on every route"
    safer_than = [risk_key(best) < risk_key(other) for other in others]
    if all(safer_than):
        return "also the safest"
    if any(safer_than):
        return "no other route is safer"
    return "the weather risk is about the same on every route"


def _describe_benefit(best, fastest):
    """What the extra time buys, at the first level where the ranking found a difference."""
    for risk in (Risk.NO_TRAVEL, Risk.SEVERE, Risk.HIGH):
        fewer, more = ranked_miles(best, risk), ranked_miles(fastest, risk)
        if fewer == more:
            continue
        level = risk.name.replace("_", " ").title()
        unit = "mile" if more == 1 else "miles"
        miles = f"{more:,} {unit} of {level} risk{_describe_cause((best, fastest), risk)}"
        if best.miles_by_risk[risk] == 0:
            return f"avoids {miles}"
        some = f"{fewer:,}" if fewer else "under 1"
        return f"has {some} instead of {miles}"
    return "the weather risk is lower on average"


def _describe_cause(scores, risk):
    """Names the weather only if it causes most of the miles at this risk on each of the routes."""
    affected = [score for score in scores if score.miles_by_risk[risk] > 0]
    for cause in Cause:
        shares = [
            score.miles_by_hazard.get((risk, cause), 0) / score.miles_by_risk[risk]
            for score in affected
        ]
        if min(shares) == 1:
            return f" in {cause}"
        if min(shares) > 0.5:
            return f", mostly in {cause}"
    return ""


def _minutes(score):
    return round_half_up(score.duration_seconds / 60)


def _format_minutes(minutes):
    hours, minutes = divmod(minutes, 60)
    parts = [f"{hours} h" if hours else "", f"{minutes} min" if minutes else ""]
    return " ".join(filter(None, parts))
