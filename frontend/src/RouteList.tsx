import type { Route } from "./api";
import {
  describeMilesByRisk,
  formatDuration,
  formatMiles,
  formatTime,
  routeName,
} from "./wording";

type RouteListProps = {
  routes: Route[];
  selectedIndex: number;
  onSelect: (index: number) => void;
};

export function RouteList({ routes, selectedIndex, onSelect }: RouteListProps) {
  return (
    <fieldset className="route-list">
      <legend>Choose a route to see it on the map</legend>
      {routes.map((route, index) => (
        <label key={index}>
          <input
            type="radio"
            name="route"
            checked={index === selectedIndex}
            onChange={() => onSelect(index)}
          />
          <span>
            <strong>{routeName(index)}</strong>
            <span>Arrive {formatTime(route.arrival)}</span>
            <span>
              {formatDuration(route.duration_seconds)}, {formatMiles(route.distance_miles)}
            </span>
            <span>Weather risk: {describeMilesByRisk(route)}</span>
          </span>
        </label>
      ))}
      <p>Times are for driving only. Add your rest stops.</p>
    </fieldset>
  );
}
