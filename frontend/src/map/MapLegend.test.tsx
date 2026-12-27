import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { makeHeatPoint, makeRoute, makeTrip } from "../testTrips";
import { MapLegend } from "./MapLegend";

const trip = makeTrip([makeRoute()]);

const dangerousAtOne = { ...trip.heatmap, points: [makeHeatPoint(40, -100, [0, 4])] };
const levels = () => screen.getAllByRole("listitem").map(({ textContent }) => textContent);

test("names every color, and No Travel only where the trip has it", () => {
  render(<MapLegend trip={trip} />);
  expect(levels()).toEqual(["Low", "Moderate", "High", "Severe"]);
});

test.each([
  ["on a road", makeTrip([makeRoute({ worst_risk: 4 })])],
  ["at some hour", makeTrip([makeRoute()], { heatmap: dangerousAtOne })],
])("names No Travel when it is %s", (_, dangerous) => {
  render(<MapLegend trip={dangerous} />);
  expect(levels()).toContain("No Travel");
});

test("tells the two times apart", () => {
  render(<MapLegend trip={trip} />);
  const legend = screen.getByRole("region", { name: "Colors on the map" });
  expect(legend).toHaveTextContent("Road when you get there");
  expect(legend).toHaveTextContent("Glow right now on the slider");
  expect(legend).toHaveTextContent("Weather check, tap for details");
});

test("names the other routes only when there are some", () => {
  const { rerender } = render(<MapLegend trip={trip} />);
  expect(screen.queryByText(/Other routes/)).not.toBeInTheDocument();
  rerender(<MapLegend trip={makeTrip([makeRoute(), makeRoute()])} />);
  expect(screen.getByRole("region")).toHaveTextContent("Other routes, tap to choose");
});
