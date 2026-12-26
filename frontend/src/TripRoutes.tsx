import type { Route } from "./api";
import { CheckpointTable } from "./CheckpointTable";
import { RouteList } from "./RouteList";

type TripRoutesProps = {
  routes: Route[];
  selectedIndex: number;
  onSelect: (index: number) => void;
};

export function TripRoutes({ routes, selectedIndex, onSelect }: TripRoutesProps) {
  const selectedRoute = routes[selectedIndex];
  return (
    <section className="trip-routes" aria-label="Routes">
      <RouteList routes={routes} selectedIndex={selectedIndex} onSelect={onSelect} />
      {selectedRoute && (
        <CheckpointTable checkpoints={selectedRoute.checkpoints} routeIndex={selectedIndex} />
      )}
    </section>
  );
}
