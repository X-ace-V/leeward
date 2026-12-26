import { act, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { Trip } from "../api";
import { createTripClock } from "../playClock";
import { makeHeatPoint, makeRoute, makeTrip } from "../testTrips";
import { MapLegend } from "./MapLegend";

const trip = makeTrip([makeRoute()]);

function renderLegend(shownTrip: Trip) {
  const clock = createTripClock(shownTrip);
  render(<MapLegend trip={shownTrip} clock={clock} />);
  return clock;
}
const dangerousAtOne = { ...trip.heatmap, points: [makeHeatPoint(40, -100, [0, 4])] };
const levels = () => screen.getAllByRole("listitem").map(({ textContent }) => textContent);

test("names every color, and No Travel only where the trip has it", () => {
  renderLegend(trip);
  expect(levels()).toEqual(["Low", "Moderate", "High", "Severe"]);
});

test.each([
  ["on a road", makeTrip([makeRoute({ worst_risk: 4 })])],
  ["at some hour", makeTrip([makeRoute()], { heatmap: dangerousAtOne })],
])("names No Travel when it is %s", (_, dangerous) => {
  renderLegend(dangerous);
  expect(levels()).toContain("No Travel");
});

test("tells the two times apart, and the time of the glow follows the clock", () => {
  const clock = renderLegend(trip);
  const legend = screen.getByRole("region", { name: "Colors on the map" });
  expect(legend).toHaveTextContent("Road weather when you get there");
  expect(legend).toHaveTextContent("Glow weather at Mon 7:00 AM");

  act(() => clock.setHour(2.5));
  expect(legend).toHaveTextContent("Glow weather at Mon 9:30 AM");
});

test("where the forecast ends, only the road is explained", () => {
  const long = makeRoute();
  long.checkpoints[1]!.eta = "2026-12-31T14:00:00Z";
  const clock = renderLegend(makeTrip([long]));
  act(() => clock.setHour(48));
  expect(screen.getByText("Glow")).toBeInTheDocument();
  act(() => clock.setHour(49));
  expect(screen.queryByText("Glow")).not.toBeInTheDocument();
  expect(screen.getByText("Road")).toBeInTheDocument();
});
