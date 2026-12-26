import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Risk } from "../api";
import { makeCheckpoint, makeHeatPoint, makeRoute, makeTrip } from "../testTrips";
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
    addLayer: vi.fn(),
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

const windy = makeCheckpoint({ mile: 210.4, risk: 2, wind_mph: 38, rain_in_hr: 0.12 });
const trip = makeTrip([
  makeRoute({ checkpoints: [windy, makeCheckpoint({ mile: 235 })] }),
  makeRoute(),
]);
const onSelectRoute = vi.fn();

const tripMap = (selectedIndex = 0, shownTrip: typeof trip | null = trip) => (
  <TripMap trip={shownTrip} selectedIndex={selectedIndex} onSelectRoute={onSelectRoute} />
);
const emit = (type: string, event: object = { point: { x: 5, y: 5 } }) =>
  act(() => fakeMap.listeners.get(type)?.forEach((listen) => listen(event)));
const latestData = (source: string) => fakeMap.sources.get(source)!.setData.mock.lastCall![0];

const heatUpdates = () => fakeMap.sources.get("heat")!.updateImage;
const latestHeat = (): ImageData => heatUpdates().mock.lastCall![0].image;
const slider = () => screen.getByRole("slider", { name: "Forecast time" });
/** The least red in any visible cell. Red falls as risk rises. */
const leastRed = ({ data }: ImageData) =>
  Math.min(...data.filter((_, index) => index % 4 === 0 && data[index + 3]));

/** Makes the next clicks land on one feature of each given layer. */
function putUnderPointer(indexByLayer: Record<string, number>) {
  fakeMap.queryRenderedFeatures.mockImplementation((_box, { layers: [layer] }) =>
    layer in indexByLayer ? [{ properties: { index: indexByLayer[layer] } }] : [],
  );
}

beforeEach(() => {
  vi.clearAllMocks();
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

test("draws and fits the trip, with a legend in words", () => {
  render(tripMap());
  emit("style.load");

  expect(latestData("routes").features).toHaveLength(2);
  expect(latestData("trip-ends").features).toHaveLength(2);
  expect(latestData("checkpoints").features).toHaveLength(2);
  expect(fakeMap.fitBounds).toHaveBeenCalledOnce();
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    "Low",
    "Moderate",
    "High",
    "Severe",
    "No Travel",
  ]);
});

test("the heat lies under the roads, routes and place names", () => {
  render(tripMap());
  emit("style.load");

  const placements = fakeMap.addLayer.mock.calls.map(([layer, before]) => [layer.id, before]);
  expect(placements).toContainEqual(["heat", "roads"]);
  expect(placements).toContainEqual(["routes", "place-names"]);
  expect(fakeMap.setLayoutProperty).toHaveBeenLastCalledWith("heat", "visibility", "visible");
});

test("moving the slider recolours the heat and nothing else", () => {
  const risks = Array.from({ length: 49 }, (_, hour): Risk => (hour === 12 ? 4 : 0));
  const heatmap = { ...trip.heatmap, points: [makeHeatPoint(39.74, -104.98, risks)] };
  render(tripMap(0, { ...trip, heatmap }));
  emit("style.load");
  const calm = latestHeat();
  fireEvent.change(slider(), { target: { value: "12" } });

  expect(leastRed(calm)).toBe(0xf1);
  expect(leastRed(latestHeat())).toBe(0x54);
  expect(heatUpdates()).toHaveBeenCalledTimes(2);
  expect(fakeMap.sources.get("routes")!.setData).toHaveBeenCalledOnce();
  expect(fakeMap.fitBounds).toHaveBeenCalledOnce();
});

test("another selection keeps the map and its position", () => {
  const { rerender } = render(tripMap());
  emit("style.load");
  rerender(tripMap(1));

  expect(fakeMap.setFilter).toHaveBeenLastCalledWith("selected-route", ["==", ["get", "index"], 1]);
  expect(latestData("checkpoints").features).toHaveLength(2);
  expect(createMap).toHaveBeenCalledOnce();
  expect(fakeMap.fitBounds).toHaveBeenCalledOnce();
  expect(fakeMap.sources.get("routes")!.setData).toHaveBeenCalledOnce();
});

test("clicking a line selects its route", () => {
  render(tripMap());
  emit("style.load");
  putUnderPointer({ routes: 1 });
  emit("click");

  expect(onSelectRoute).toHaveBeenCalledExactlyOnceWith(1);
});

test("clicking a dot shows its weather, not the route under it", () => {
  const { rerender } = render(tripMap());
  emit("style.load");
  putUnderPointer({ checkpoints: 0, routes: 1 });
  emit("click");

  expect(screen.getByText("High risk")).toBeInTheDocument();
  expect(screen.getByText("Mile 210, Mon, Dec 28, 7:00 AM MST")).toBeInTheDocument();
  expect(screen.getByText("Wind 38 mph, rain 0.12 in/hr, no snow")).toBeInTheDocument();
  expect(onSelectRoute).not.toHaveBeenCalled();

  rerender(tripMap(1));
  expect(screen.queryByText("High risk")).not.toBeInTheDocument();
});

test("clicking elsewhere closes the details", () => {
  render(tripMap());
  emit("style.load");
  putUnderPointer({ checkpoints: 0 });
  emit("click");
  putUnderPointer({});
  emit("click");

  expect(screen.queryByText("High risk")).not.toBeInTheDocument();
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
