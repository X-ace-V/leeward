"""Where along a route to check the weather, and when the truck gets there."""

from bisect import bisect_right
from datetime import timedelta
from itertools import accumulate, pairwise
from math import ceil, cos, hypot, radians

from trips.types import Checkpoint, Point, TripError

SAME_PLACE_MILES = 0.01
MAX_LINE_POINTS = 3_000


def place_checkpoints(route, departure, spacing_miles):
    """Checkpoints at mile 0, every spacing_miles, and the destination."""
    if route.distance_miles <= SAME_PLACE_MILES:
        raise TripError("These two places are at the same spot. Please change one.", 400)
    point_miles = _miles_at_points(route)
    lats, lons = zip(*route.points)
    progress_miles = [progress.miles for progress in route.progress]
    progress_seconds = [progress.seconds for progress in route.progress]

    miles = _checkpoint_miles(route.distance_miles, spacing_miles)
    return [
        Checkpoint(
            point=Point(
                _interpolate(mile, point_miles, lats),
                _interpolate(mile, point_miles, lons),
            ),
            mile=mile,
            eta=departure + timedelta(seconds=_interpolate(mile, progress_miles, progress_seconds)),
            miles_covered=covered,
        )
        for mile, covered in zip(miles, _miles_covered(miles), strict=True)
    ]


def simplify(points):
    """Thin a line for the browser by dropping points that sit close together."""
    if len(points) <= MAX_LINE_POINTS:
        return points
    # Each kept point uses up at least this much of the line, which caps how many are kept.
    min_gap = sum(_distance(a, b) for a, b in pairwise(points)) / (MAX_LINE_POINTS - 2)
    kept = [points[0]]
    for point in points[1:-1]:
        if _distance(kept[-1], point) > min_gap:
            kept.append(point)
    return [*kept, points[-1]]


def _checkpoint_miles(distance_miles, spacing_miles):
    regular = (i * spacing_miles for i in range(ceil(distance_miles / spacing_miles)))
    return [mile for mile in regular if distance_miles - mile > SAME_PLACE_MILES] + [distance_miles]


def _miles_covered(miles):
    """Split the road halfway between neighbouring checkpoints."""
    halfway = [(a + b) / 2 for a, b in pairwise(miles)]
    return [end - start for start, end in pairwise([0, *halfway, miles[-1]])]


def _miles_at_points(route):
    """Miles driven at every point, scaled to agree with the route's progress."""
    miles = [route.progress[0].miles]
    for start, end in pairwise(route.progress):
        span = route.points[start.index : end.index + 1]
        driven = list(accumulate(_distance(a, b) for a, b in pairwise(span)))
        if driven:
            scale = (end.miles - start.miles) / driven[-1] if driven[-1] else 0
            miles += [start.miles + distance * scale for distance in driven]
    return miles


def _distance(a, b):
    """Distance in degrees of latitude. Only ever compared with other distances."""
    return hypot(b.lat - a.lat, (b.lon - a.lon) * cos(radians(a.lat)))


def _interpolate(x, xs, ys):
    """The y at x on the line through (xs, ys), held flat beyond either end."""
    after = bisect_right(xs, x)
    if after == 0:
        return ys[0]
    if after == len(xs):
        return ys[-1]
    before = after - 1
    fraction = (x - xs[before]) / (xs[after] - xs[before])
    return ys[before] + fraction * (ys[after] - ys[before])
