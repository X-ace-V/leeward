import { lazy, Suspense, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { planTrip, type Trip, type TripRequest } from "./api";
import { MapBoundary } from "./map/MapBoundary";
import { Scene } from "./scene/Scene";
import { TripAnswer } from "./TripAnswer";
import { TripForm } from "./TripForm";
import { TripRoutes } from "./TripRoutes";
import { TripSummary } from "./TripSummary";
import { withViewTransition } from "./viewTransition";
import { Wordmark } from "./Wordmark";

type PlannedTrip = { request: TripRequest; trip: Trip };

const loadMap = () => import("./map/TripMap");
const TripMap = lazy(loadMap);

/** The map library is large, so it loads while the driver types. */
function preloadMap() {
  // MapBoundary tells the driver if the map is still missing when it is needed.
  loadMap().catch(() => {});
}

export function App() {
  const [isLanding, setIsLanding] = useState(true);
  const [isMapStarted, setIsMapStarted] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(true);
  const [planned, setPlanned] = useState<PlannedTrip | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [error, setError] = useState("");
  const [isPlanning, setIsPlanning] = useState(false);
  const form = useRef<HTMLDivElement>(null);
  const trip = planned?.trip ?? null;

  async function handleSubmit(request: TripRequest) {
    setPlanned(null);
    setSelectedIndex(0);
    setError("");
    setIsPlanning(true);
    try {
      const trip = await planTrip(request);
      await withViewTransition(() => {
        setPlanned({ request, trip });
        setIsPlanning(false);
        setIsLanding(false);
        setIsFormOpen(false);
      });
      // Starting the map takes long enough to make the transition stutter.
      setIsMapStarted(true);
    } catch (error) {
      setError((error as Error).message);
      setIsPlanning(false);
    }
  }

  function handleEdit() {
    // A hidden input cannot take the focus, so the form has to open first.
    flushSync(() => setIsFormOpen(true));
    form.current?.querySelector("input")?.focus();
  }

  return (
    <>
      {isLanding && <Scene isHurrying={isPlanning} />}
      <main className={isLanding ? "landing" : "results"}>
        <div className="trip-panel">
          <h1 className={isLanding ? "visually-hidden" : undefined}>
            <Wordmark />
          </h1>
          {isLanding && (
            <p className="intro">Find the safest truck route for the weather on your trip.</p>
          )}
          {planned && !isFormOpen && <TripSummary request={planned.request} onEdit={handleEdit} />}
          {/* Hidden, not removed, so that it keeps the driver's answers. */}
          <div ref={form} hidden={!isFormOpen} onChange={preloadMap}>
            <TripForm isPlanning={isPlanning} onSubmit={handleSubmit} />
          </div>
          {error && (
            <p className="error trip-error" role="alert">
              {error}
            </p>
          )}
          <p className="planning-status" role="status">
            {isPlanning &&
              "Finding truck routes and checking the weather along them. This can take about 15 seconds."}
          </p>
          {trip && <TripAnswer trip={trip} />}
        </div>
        {!isLanding && (
          <div className="trip-map">
            <MapBoundary trip={trip}>
              {isMapStarted && (
                <Suspense>
                  <TripMap
                    trip={trip}
                    selectedIndex={selectedIndex}
                    onSelectRoute={setSelectedIndex}
                  />
                </Suspense>
              )}
            </MapBoundary>
          </div>
        )}
        {trip && (
          <TripRoutes
            routes={trip.routes}
            selectedIndex={selectedIndex}
            onSelect={setSelectedIndex}
          />
        )}
      </main>
    </>
  );
}
