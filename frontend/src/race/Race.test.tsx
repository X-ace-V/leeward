import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Route, Trip } from "../api";
import { planDrive } from "../map/drive";
import { createTripClock, type PlayClock } from "../playClock";
import { makeHeatPoint, makeStraightRoute, makeTrip } from "../testTrips";
import { Race } from "./Race";
import { describeProgress } from "./raceWords";

const DEPARTURE = "2026-12-28T14:00:00Z";

/** Leaves at 7:00 AM and drives half an hour from one risk to the next. */
function makeRacer(risks: Route["worst_risk"][], changes: Partial<Route> = {}): Route {
  const route = makeStraightRoute(risks, DEPARTURE);
  const duration_seconds = (risks.length - 1) * 1800;
  const distance = route.distance_miles;
  return { ...route, duration_seconds, miles_by_risk: [distance - 25, 0, 25, 0, 0], ...changes };
}

const safe = makeRacer([0, 0, 0, 0, 0, 0, 0], { badges: ["Safest"], miles_by_risk: [150, 0, 0, 0, 0] });
const fast = makeRacer([0, 0, 2, 0, 0], { badges: ["Fastest"] });
const trip = makeTrip([safe, fast]);

function RaceOf({ trip, clock }: { trip: Trip; clock: PlayClock }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  return (
    <Race
      trip={trip}
      spacingMiles={25}
      clock={clock}
      selectedIndex={selectedIndex}
      onSelect={setSelectedIndex}
    />
  );
}

function renderRace(shownTrip = trip) {
  const clock = createTripClock(shownTrip);
  render(<RaceOf trip={shownTrip} clock={clock} />);
  return clock;
}

const lane = (index: number) => screen.getAllByRole("radio")[index]!.closest("label")!;
const slider = () => screen.getByRole("slider", { name: "Time on your trip" });
const announced = () => screen.getByRole("status").textContent;

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  return () => vi.unstubAllGlobals();
});

test("a lane says everything about its route in its name", () => {
  renderRace();
  expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("aria-label"))).toEqual([
    "Route 1, Safest, Arrive 10:00 AM, 3 h, Low risk for all 150 miles",
    "Route 2, Fastest, Arrive 9:00 AM, 2 h, High risk for 25 of 100 miles",
  ]);
});

test("lanes tell the whole route at rest, then the weather, then who came first", () => {
  const clock = renderRace();
  expect(lane(1)).toHaveTextContent("High risk for 25 of 100 miles");
  expect(screen.getByText("Leave")).toBeInTheDocument();

  act(() => clock.setHour(1));
  expect(lane(0)).toHaveTextContent("Calm");
  expect(lane(1)).toHaveTextContent("High risk, wind 12 mph");
  expect(lane(1)).toHaveTextContent("Arrive 9:00 AM");

  act(() => clock.setHour(2.5));
  expect(lane(1)).toHaveTextContent("Arrived 9:00 AM");
  expect(lane(1)).toHaveTextContent("First to arrive");
  expect(announced()).toBe("");

  act(() => clock.setHour(3));
  expect(lane(0)).toHaveTextContent("Low risk for all 150 miles");
  expect(announced()).toBe("All arrived");
  expect(screen.getByRole("button", { name: "Play again" })).toBeInTheDocument();

  act(() => clock.setHour(4));
  expect(screen.getByText("After your trip")).toBeInTheDocument();
  expect(announced()).toBe("");
});

test("the slider moves the time and tells what happens on the chosen route", async () => {
  const clock = renderRace();
  await userEvent.click(screen.getAllByRole("radio")[1]!);
  slider().focus();
  fireEvent.change(slider(), { target: { value: "0.7" } });
  expect(clock.getState()).toMatchObject({ hour: 3, status: "paused" });

  await userEvent.keyboard("{PageDown}{PageDown}{ArrowLeft}");
  expect(clock.getState().hour).toBeCloseTo(3 - 9 / 12);
  await userEvent.keyboard("{PageDown}{PageDown}{PageDown}{PageDown}{ArrowRight}{ArrowRight}");
  expect(clock.getState().hour).toBeCloseTo(3 - 9 / 12 - 16 / 12 + 2 / 12);
  expect(slider()).toHaveAttribute("aria-valuetext", "Mon 8:05 AM. Route 2: High risk, wind 12 mph");
});

test("the slider tells the worst weather on the road at that hour, also after the trip", () => {
  const risks = Array.from({ length: 49 }, (_, hour): 0 | 3 => (hour === 12 ? 3 : 0));
  const { lat, lon } = safe.checkpoints[0]!;
  const heatmap = { start: "2026-12-28T15:00:00Z", points: [makeHeatPoint(lat, lon, risks)] };
  const clock = renderRace(makeTrip([safe, fast], { heatmap }));

  act(() => clock.setHour(12));
  expect(slider().getAttribute("aria-valuetext")).toMatch(/Worst on the road at this time: Severe risk$/);
  act(() => clock.setHour(13));
  expect(slider().getAttribute("aria-valuetext")).not.toContain("Worst");
});

test("a dangerous stretch between two steps of the words is still told", () => {
  // A day long, so the words change once an hour, but the storm lasts half an hour.
  const risks = Array.from({ length: 49 }, (_, index): 0 | 3 => (index === 3 ? 3 : 0));
  const day = makeRacer(risks);
  const clock = createTripClock(makeTrip([day]));
  const wordsAt = (hour: number) =>
    describeProgress(day, [day], planDrive(day), clock, { status: "playing", hour, weatherSeconds: 0 });
  expect(wordsAt(1.1)).toBe("Calm");
  expect(wordsAt(1.5)).toMatch(/^Severe risk/);
  expect(wordsAt(2.1)).toMatch(/^Severe risk/);
  expect(wordsAt(3.1)).toBe("Calm");
});

test("a route with No Travel miles says so all the way, also when it arrives first", () => {
  const closed = makeRacer([0, 0, 4, 0, 0], { worst_risk: 4, miles_by_risk: [75, 0, 0, 0, 25] });
  const clock = renderRace(makeTrip([safe, closed]));
  for (const hour of [0, 0.5, 2.5, 3]) {
    act(() => clock.setHour(hour));
    expect(lane(1)).toHaveTextContent("No Travel risk for 25 of 100 miles");
  }
});

test("choosing a lane leaves the trip playing", async () => {
  const clock = renderRace();
  await userEvent.click(screen.getByRole("button", { name: "Play" }));
  const { hour } = clock.getState();
  await userEvent.click(lane(1));

  expect(screen.getAllByRole("radio")[1]).toBeChecked();
  expect(clock.getState().status).toBe("playing");
  expect(clock.getState().hour).toBeGreaterThanOrEqual(hour);
  await userEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(clock.getState().status).toBe("paused");
});

test("nobody arrives when no route is safe", () => {
  const clock = renderRace(makeTrip([makeRacer([0, 4, 0], { miles_by_risk: [25, 0, 0, 0, 25] })], { can_travel: false }));
  expect(screen.getByRole("radio")).toHaveAccessibleName("Route 1, 1 h, No Travel risk for 25 of 50 miles");
  for (const hour of [0, 0.5, 1]) {
    act(() => clock.setHour(hour));
    expect(lane(0)).toHaveTextContent("Route 1No Travel risk for 25 of 50 miles1 h");
    expect(screen.getByText("Stay parked")).toBeInTheDocument();
    expect(announced()).toBe("");
  }
});

test("a single route simply arrives", () => {
  const clock = renderRace(makeTrip([safe]));
  act(() => clock.setHour(3));
  expect(announced()).toBe("Arrived");
});

test("says where the forecast ends on a drive that takes longer", () => {
  const risks = Array<0>(101).fill(0);
  const clock = renderRace(makeTrip([makeRacer(risks)]));
  expect(screen.queryByText("Forecast to 48 h")).not.toBeInTheDocument();
  act(() => clock.setHour(49));
  expect(screen.getByText("Weather on the map ends at 48 hours")).toBeInTheDocument();
});

test("the weather checks follow the chosen route and start closed", async () => {
  renderRace();
  await userEvent.click(lane(1));
  const summary = screen.getByText("Weather checks every 25 miles");
  expect(summary.closest("details")).not.toHaveAttribute("open");
  await userEvent.click(summary);

  const table = screen.getByRole("table", { name: "Route 2" });
  const [, , , check] = within(table).getAllByRole("row");
  expect(check).toHaveTextContent("50Mon 8:00 AMHighWind 12 mph, no rain, no snow");
});
