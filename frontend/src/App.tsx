import { useState } from "react";

import { planTrip, type Trip, type TripRequest } from "./api";
import { TripForm } from "./TripForm";
import { TripResults } from "./TripResults";

export function App() {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [error, setError] = useState("");
  const [isPlanning, setIsPlanning] = useState(false);

  async function handleSubmit(request: TripRequest) {
    setTrip(null);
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
    <div className="app">
      <main className="trip-panel">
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
      </main>
      <section className="results" aria-label="Your routes" aria-live="polite">
        <TripResults trip={trip} />
      </section>
    </div>
  );
}
