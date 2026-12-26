import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { makeCheckpoint, makeRoute, makeTrip } from "../testTrips";
import { MapBoundary } from "./MapBoundary";
import TripMap from "./TripMap";

const { fakeMap, createMap } = vi.hoisted(() => {
  type Listener = (event: object) => void;
  const listeners = new Map<string, Set<Listener>>();
  const sources = new Map<string, Record<"setData" | "updateImage", ReturnType<typeof vi.fn>>>();
  const STYLE_LAYERS = [
    { id: "water", type: "fill" },
    { id: "roads", type: "line" },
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
    setStyle: vi.fn(),
    setGlobalStateProperty: vi.fn(),
    getContainer: () => ({ clientWidth: 800, clientHeight: 800 }),
    project: ([lon, lat]: [number, number]) => ({ x: (lon + 110) * 20, y: (50 - lat) * 20 }),
    addControl: vi.fn(),
    setFilter: vi.fn(),
    setLayoutProperty: vi.fn(),
    fitBounds: vi.fn(),
    remove: vi.fn(),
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
    on = () => {};
    off = () => {};
    remove = () => this.content?.remove();
  },
}));

const windy = makeCheckpoint({ risk: 2, wind_mph: 38, rain_in_hr: 0.12 });
const trip = makeTrip([
  makeRoute({ checkpoints: [windy, makeCheckpoint({ mile: 235 })] }),
  makeRoute(),
]);
const onSelectRoute = vi.fn();

const tripMap = (selectedIndex = 0, shownTrip: typeof trip | null = trip) => (
  <TripMap request={null} trip={shownTrip} selectedIndex={selectedIndex} onSelectRoute={onSelectRoute} />
);
const emit = (type: string, event: object = { point: { x: 5, y: 5 } }) =>
  act(() => fakeMap.listeners.get(type)?.forEach((listen) => listen(event)));
const latestData = (source: string) => fakeMap.sources.get(source)!.setData.mock.lastCall![0];

const slider = () => screen.getByRole("slider", { name: "Time on your trip" });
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
  expect(screen.queryByRole("list", { name: "Weather risk" })).not.toBeInTheDocument();
  expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  expect(fakeMap.setLayoutProperty).toHaveBeenLastCalledWith("heat", "visibility", "none");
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

test("a new trip starts at the first hour again", () => {
  const { rerender } = render(tripMap());
  emit("style.load");
  fireEvent.change(slider(), { target: { value: "12" } });
  // The page clears the old trip while it plans the next one.
  rerender(tripMap(0, null));
  rerender(tripMap());

  expect(slider()).toHaveValue("0");
});
