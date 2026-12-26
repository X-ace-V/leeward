import { lazy, Suspense, useState } from "react";

import { planTrip, type Trip, type TripRequest } from "./api";
import { MapBoundary } from "./map/MapBoundary";
import { TripAnswer } from "./TripAnswer";
import { TripForm } from "./TripForm";
import { TripRoutes } from "./TripRoutes";

// The map library is large, so the form does not wait for it.
const TripMap = lazy(() => import("./map/TripMap"));

export function App() {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [error, setError] = useState("");
  const [isPlanning, setIsPlanning] = useState(false);

  async function handleSubmit(request: TripRequest) {
    setTrip(null);
    setSelectedIndex(0);
    setError("");
    setIsPlanning(true);
    try {
      setTrip(await planTrip(request));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setIsPlanning(false);
    }
  }

  return (
    <main className="app">
      <div className="trip-panel">
        <h1>Leeward</h1>
        <p className="intro">Find the safest truck route for the weather on your trip.</p>
        <TripForm isPlanning={isPlanning} onSubmit={handleSubmit} />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="visually-hidden" role="status">
          {isPlanning && "Checking routes and weather"}
        </p>
        {trip && <TripAnswer trip={trip} />}
      </div>
      <div className="trip-map">
        <MapBoundary trip={trip}>
          <Suspense>
            <TripMap trip={trip} selectedIndex={selectedIndex} onSelectRoute={setSelectedIndex} />
          </Suspense>
        </MapBoundary>
      </div>
      {trip && (
        <TripRoutes
          routes={trip.routes}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
        />
      )}
    </main>
  );
}
