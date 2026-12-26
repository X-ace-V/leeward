import { act, render, screen } from "@testing-library/react";
import type { Feature } from "geojson";
import { beforeEach, expect, test, vi } from "vitest";

import type { Risk, TripRequest } from "../api";
import { makeCheckpoint, makeHeatPoint, makeRoute, makeTrip } from "../testTrips";
import { createTripClock, type PlayClock } from "../playClock";
import { MapBoundary } from "./MapBoundary";
import TripMap from "./TripMap";

const { fakeMap, createMap } = vi.hoisted(() => {
  type Listener = (event: object) => void;
  const listeners = new Map<string, Set<Listener>>();
  const sources = new Map<string, Record<"setData" | "updateImage", ReturnType<typeof vi.fn>>>();
  const STYLE_LAYERS = [
    { id: "water", type: "fill" },
    { id: "state-lines", type: "line" },
    { id: "place-names", type: "symbol" },
  ];
  const fakeMap = {
    listeners,
    sources,
    on: (type: string, listener: Listener) => {
      listeners.set(type, (listeners.get(type) ?? new Set()).add(listener));
    },
    off: (type: string, listener: Listener) => listeners.get(type)?.delete(listener),
    addSource: (id: string) => sources.set(id, { setData: vi.fn(), updateImage: vi.fn() }),
    getSource: (id: string) => sources.get(id),
    getStyle: () => ({ layers: STYLE_LAYERS }),
    getCanvas: () => document.createElement("canvas"),
    touchZoomRotate: { disableRotation: () => {} },
    addImage: vi.fn(),
    addLayer: vi.fn(),
    addControl: vi.fn(),
    setStyle: vi.fn(),
    setGlobalStateProperty: vi.fn(),
    // Twenty pixels for each degree, with west on the left and south at the bottom.
    getContainer: () => ({ clientWidth: 800, clientHeight: 800 }),
    getZoom: () => 4,
    project: ([lon, lat]: [number, number]) => ({ x: (lon + 110) * 20, y: (50 - lat) * 20 }),
    setLayoutProperty: vi.fn(),
    fitBounds: vi.fn(),
    remove: vi.fn(),
    once: vi.fn(),
    isMoving: () => false,
    setPaintProperty: vi.fn(),
    keyboard: { disableRotation: () => {} },
    queryRenderedFeatures: vi.fn(),
  };
  return { fakeMap, createMap: vi.fn() };
});

vi.mock("maplibre-gl", () => ({
  MapLibreMap: createMap,
  Marker: class {
    setLngLat = vi.fn();
    addTo = vi.fn();
    remove = vi.fn();
  },
  NavigationControl: class {},
  setWorkerUrl: () => {},
  Popup: class {
    content?: Element;
    setLngLat = () => this;
    setDOMContent = (content: Element) => {
      this.content = content;
      return this;
    };
    addTo = () => {
      document.body.append(this.content!);
      return this;
    };
    remove = () => this.content?.remove();
  },
}));

const windy = makeCheckpoint({ mile: 0, risk: 2, wind_mph: 38, rain_in_hr: 0.12 });
const windyRoute = makeRoute({ points: [[39.74, -104.98], [40.5, -100], [41.26, -95.93]] });
const trip = makeTrip([
  { ...windyRoute, checkpoints: [windy, windyRoute.checkpoints[1]!] },
  makeRoute({ points: [[39.74, -104.98], [37, -100], [41.26, -95.93]] }),
]);
const request: TripRequest = {
  origin: { name: "Denver, CO", lat: 39.74, lon: -104.98 },
  destination: { name: "Omaha, NE", lat: 41.26, lon: -95.93 },
  departure: "2026-12-28T14:00:00Z",
  load_lb: 30000,
  spacing_miles: 50,
};
const ON_ROAD = { point: { x: 50, y: 103 }, lngLat: { lng: -104.98, lat: 39.74 } };
const OFF_ROAD = { point: { x: 5, y: 5 }, lngLat: { lng: -120, lat: 48 } };
const onSelectRoute = vi.fn();

const tripMap = (
  selectedIndex = 0,
  shownTrip: typeof trip | null = trip,
  clock: PlayClock | null = shownTrip && createTripClock(shownTrip),
) => (
  <TripMap
    request={request}
    trip={shownTrip}
    clock={clock}
    selectedIndex={selectedIndex}
    onSelectRoute={onSelectRoute}
  />
);
const emit = (type: string, event: object = OFF_ROAD) =>
  act(() => fakeMap.listeners.get(type)?.forEach((listen) => listen(event)));
const latestData = (source: string) => fakeMap.sources.get(source)!.setData.mock.lastCall![0];
const namesOn = (source: string) =>
  latestData(source).features.map(({ properties }: Feature) => properties!.name);

const risksOn = (source: string) =>
  latestData(source).features.map(({ properties }: Feature) => properties!.risk);

const heatUpdates = () => fakeMap.sources.get("heat")!.updateImage;
const latestHeat = (): ImageData => heatUpdates().mock.lastCall![0].image;
const opacity = ({ data }: ImageData) => Math.max(...data.filter((_, index) => index % 4 === 3));

/** Makes the next clicks land on the line of a route, or on none. */
function putUnderPointer(...indexes: number[]) {
  fakeMap.queryRenderedFeatures.mockReturnValue(indexes.map((index) => ({ properties: { index } })));
}

beforeEach(() => {
  vi.clearAllMocks();
  // Without motion, the haze is at its hour at once.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduced-motion") }));
  // jsdom has no ImageData.
  vi.stubGlobal(
    "ImageData",
    class {
      constructor(
        public data: Uint8ClampedArray,
        public width: number,
        public height: number,
      ) {}
    },
  );
  fakeMap.listeners.clear();
  fakeMap.sources.clear();
  createMap.mockImplementation(function () {
    return fakeMap;
  });
});

test("before a trip, it is a plain map", () => {
  render(tripMap(0, null));
  emit("style.load");

  expect(latestData("routes").features).toEqual([]);
  expect(fakeMap.fitBounds).not.toHaveBeenCalled();
  expect(fakeMap.setLayoutProperty).toHaveBeenLastCalledWith("heat", "visibility", "none");
});

test("draws and fits the trip, and names its cities", () => {
  render(tripMap());
  emit("style.load");

  expect(latestData("routes").features).toHaveLength(2);
  expect(risksOn("road")).toEqual([2, 0]);
  expect(namesOn("trip-cities")).toEqual(["Denver", "Omaha"]);
  expect(risksOn("route-risks")).toEqual([2]);
  expect(fakeMap.fitBounds).toHaveBeenCalledOnce();
});

test("the haze lies under the lines, and the lines under the place names", () => {
  render(tripMap());
  emit("style.load");

  const placements = fakeMap.addLayer.mock.calls.map(([layer, before]) => [layer.id, before]);
  expect(placements).toContainEqual(["heat", "state-lines"]);
  expect(placements).toContainEqual(["routes", "place-names"]);
  expect(fakeMap.setLayoutProperty).toHaveBeenLastCalledWith("heat", "visibility", "visible");
});

test("the clock moves the haze and nothing else", () => {
  const risks = Array.from({ length: 49 }, (_, hour): Risk => (hour === 12 ? 4 : 0));
  const heatmap = { ...trip.heatmap, points: [makeHeatPoint(39.74, -104.98, risks)] };
  const stormyTrip = { ...trip, heatmap };
  const clock = createTripClock(stormyTrip);
  render(tripMap(0, stormyTrip, clock));
  emit("style.load");
  expect(opacity(latestHeat())).toBe(0);
  const roadsDrawn = fakeMap.sources.get("road")!.setData.mock.calls.length;
  clock.setHour(12);

  expect(opacity(latestHeat())).toBeGreaterThan(100);
  expect(fakeMap.sources.get("road")!.setData).toHaveBeenCalledTimes(roadsDrawn);
  expect(fakeMap.fitBounds).toHaveBeenCalledOnce();
});

test("another selection keeps the map and its position, and does not start the time anew", () => {
  const clock = createTripClock(trip);
  const { rerender } = render(tripMap(0, trip, clock));
  emit("style.load");
  clock.setHour(5);
  const hazesDrawn = heatUpdates().mock.calls.length;
  rerender(tripMap(1, trip, clock));

  expect(risksOn("road")).toEqual([0]);
  expect(heatUpdates()).toHaveBeenCalledTimes(hazesDrawn);
  expect(createMap).toHaveBeenCalledOnce();
  expect(fakeMap.fitBounds).toHaveBeenCalledOnce();
  expect(fakeMap.once).toHaveBeenCalledOnce();
});

test("a trip that is gone leaves nothing behind that listens", () => {
  const clock = createTripClock(trip);
  const { rerender } = render(tripMap(0, trip, clock));
  emit("style.load");
  const hazesDrawn = heatUpdates().mock.calls.length;
  rerender(tripMap(0, null));
  clock.setHour(5);

  expect(heatUpdates()).toHaveBeenCalledTimes(hazesDrawn);
  for (const type of ["move", "moveend", "render", "idle"]) {
    expect(fakeMap.listeners.get(type)?.size ?? 0).toBe(0);
  }
});

test("clicking a line selects its route", () => {
  render(tripMap());
  emit("style.load");
  putUnderPointer(1);
  emit("click");

  expect(onSelectRoute).toHaveBeenCalledExactlyOnceWith(1);
});

test("pointing at the road shows its checkpoint, not the route under it", () => {
  const { rerender } = render(tripMap());
  emit("style.load");
  putUnderPointer(1);
  emit("click", ON_ROAD);

  expect(screen.getByText("Mile 0, Mon, Dec 28, 7:00 AM MST")).toBeInTheDocument();
  expect(screen.getByText("Wind 38 mph, rain 0.12 in/hr, no snow")).toBeInTheDocument();
  expect(onSelectRoute).not.toHaveBeenCalled();

  rerender(tripMap(1));
  expect(screen.queryByText(/^Mile/)).not.toBeInTheDocument();
});

test("leaving the road closes the details", () => {
  render(tripMap());
  emit("style.load");
  putUnderPointer();
  emit("mousemove", ON_ROAD);
  expect(screen.getByText(/^Mile/)).toBeInTheDocument();
  emit("mousemove", OFF_ROAD);
  expect(screen.queryByText(/^Mile/)).not.toBeInTheDocument();
});

test("a browser that cannot draw the map gets an explanation", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  createMap.mockImplementation(function () {
    throw new Error("No WebGL");
  });
  render(<MapBoundary trip={trip}>{tripMap()}</MapBoundary>);

  expect(screen.getByText(/The map could not be shown/)).toBeInTheDocument();
});

test("a map style that fails to load gets the same explanation", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(<MapBoundary trip={trip}>{tripMap()}</MapBoundary>);
  emit("error", { error: new Error("Failed to fetch") });

  expect(screen.getByText(/The map could not be shown/)).toBeInTheDocument();
});

test("a new trip tries a failed map again", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const boundary = (shownTrip: typeof trip | null) => (
    <MapBoundary trip={shownTrip}>{tripMap(0, shownTrip)}</MapBoundary>
  );
  const { rerender } = render(boundary(trip));
  emit("error", { error: new Error("Failed to fetch") });
  rerender(boundary(null));
  emit("style.load");
  rerender(boundary(trip));

  expect(screen.queryByText(/The map could not be shown/)).not.toBeInTheDocument();
  expect(createMap).toHaveBeenCalledTimes(2);
});

test("a map that keeps failing is tried once for each new trip", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  createMap.mockImplementation(function () {
    throw new Error("No WebGL");
  });
  const { rerender } = render(<MapBoundary trip={null}>{tripMap(0, null)}</MapBoundary>);
  rerender(<MapBoundary trip={trip}>{tripMap()}</MapBoundary>);

  expect(screen.getByText(/The map could not be shown/)).toBeInTheDocument();
  expect(createMap).toHaveBeenCalledTimes(2);
});

test("a failed tile leaves the map in place", () => {
  render(<MapBoundary trip={trip}>{tripMap()}</MapBoundary>);
  emit("style.load");
  emit("error", { error: new Error("Tile not found") });

  expect(screen.queryByText(/The map could not be shown/)).not.toBeInTheDocument();
});
