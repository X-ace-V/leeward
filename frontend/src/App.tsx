import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { planTrip, type Trip, type TripRequest } from "./api";
import { EndlessRoad } from "./EndlessRoad";
import { MapBoundary } from "./map/MapBoundary";
import { createTripClock } from "./playClock";
import { Race } from "./race/Race";
import { Scene } from "./scene/Scene";
import { SearchStatus } from "./SearchStatus";
import { TripAnswer } from "./TripAnswer";
import { TripForm } from "./TripForm";
import { TripSummary } from "./TripSummary";
import { withViewTransition } from "./viewTransition";
import { Wordmark } from "./Wordmark";

type AnsweredSearch = {
  status: "answered";
  request: TripRequest;
  trip: Trip;
  /** The form is open again, above the answer. The first change takes the answer away. */
  isEditing: boolean;
};

type Search =
  | { status: "new" }
  | { status: "searching"; request: TripRequest }
  | { status: "failed"; message: string }
  | AnsweredSearch;

const loadMap = () => import("./map/TripMap");
const TripMap = lazy(loadMap);

/** The map library is large, so it loads while the driver types. */
function preloadMap() {
  // MapBoundary tells the driver if the map is still missing when it is needed.
  loadMap().catch(() => {});
}

export function App() {
  const [search, setSearch] = useState<Search>({ status: "new" });
  const [isLanding, setIsLanding] = useState(true);
  const [isMapStarted, setIsMapStarted] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const isBusy = useRef(false);
  const form = useRef<HTMLDivElement>(null);
  const isSearching = search.status === "searching";
  const isFormOpen = !isSearching && !(search.status === "answered" && !search.isEditing);
  const trip = search.status === "answered" ? search.trip : null;
  const clock = useMemo(() => trip && createTripClock(trip), [trip]);

  useEffect(() => () => clock?.halt(), [clock]);

  // Part of the change itself, so that the page glides to its new place instead of jumping there.
  useLayoutEffect(() => {
    if (search.status === "searching") document.documentElement.scrollTop = 0;
    if (search.status === "failed") form.current?.querySelector("button")?.focus();
  }, [search.status]);

  async function handleSubmit(request: TripRequest) {
    // The form stays for a moment after the press, long enough for a second one.
    if (isBusy.current) return;
    isBusy.current = true;
    // An answer that comes sooner waits for the form to fold, or the page would jump.
    const [answer] = await Promise.allSettled([
      planTrip(request),
      withViewTransition(() => setSearch({ status: "searching", request })),
    ]);
    isBusy.current = false;
    if (answer.status === "rejected") {
      const { message } = answer.reason as Error;
      await withViewTransition(() => setSearch({ status: "failed", message }));
      return;
    }
    await withViewTransition(() => {
      setSearch({ status: "answered", request, trip: answer.value, isEditing: false });
      setSelectedIndex(0);
      setIsLanding(false);
    });
    // Starting the map takes long enough to make the transition stutter.
    setIsMapStarted(true);
  }

  /** An answer must not stand beside questions it does not belong to. */
  function handleChange() {
    preloadMap();
    if (search.status === "answered") setSearch({ status: "new" });
  }

  function handleEdit(answered: AnsweredSearch) {
    // A hidden input cannot take the focus, so the form has to open first.
    flushSync(() => setSearch({ ...answered, isEditing: true }));
    form.current?.querySelector("input")?.focus();
  }

  return (
    <>
      {isLanding && <Scene isHurrying={isSearching} />}
      <main className={isLanding ? "landing" : "results"}>
        <div className="trip-panel">
          <h1 className={isLanding ? "visually-hidden" : undefined}>
            <Wordmark />
          </h1>
          {isLanding && !isSearching && (
            <p className="intro">Find the safest truck route for the weather on your trip.</p>
          )}
          <SearchStatus isSearching={isSearching} />
          {search.status === "searching" && (
            <EndlessRoad from={search.request.origin.name} to={search.request.destination.name} />
          )}
          {search.status === "answered" && !search.isEditing && (
            <TripSummary request={search.request} onEdit={() => handleEdit(search)} />
          )}
          {/* Hidden, not removed, so that it keeps the driver's answers. */}
          <div ref={form} hidden={!isFormOpen} onChange={handleChange}>
            <TripForm onSubmit={handleSubmit} />
          </div>
          {search.status === "failed" && (
            <p className="error trip-error" role="alert">
              {search.message}
            </p>
          )}
          {trip && <TripAnswer trip={trip} />}
        </div>
        {!isLanding && (
          <div className="trip-map">
            <MapBoundary trip={trip}>
              {isMapStarted && (
                <Suspense>
                  <TripMap
                    request={"request" in search ? search.request : null}
                    trip={trip}
                    clock={clock}
                    selectedIndex={selectedIndex}
                    onSelectRoute={setSelectedIndex}
                  />
                </Suspense>
              )}
            </MapBoundary>
          </div>
        )}
        {search.status === "answered" && clock && (
          <Race
            trip={search.trip}
            spacingMiles={search.request.spacing_miles}
            clock={clock}
            selectedIndex={selectedIndex}
            onSelect={setSelectedIndex}
          />
        )}
      </main>
    </>
  );
}
