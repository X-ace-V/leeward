import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { makeCheckpoint, makeRoute, makeTrip } from "./testTrips";
import { TripAnswer } from "./TripAnswer";

const calm = makeRoute();
const windy = makeRoute({
  worst_risk: 2,
  miles_by_risk: [500, 0, 40, 0, 0],
  checkpoints: [makeCheckpoint({ mile: 210, risk: 2, wind_mph: 38 })],
});
const dangerous = makeRoute({
  worst_risk: 4,
  miles_by_risk: [515, 0, 0, 0, 25],
  checkpoints: [makeCheckpoint({ mile: 120, risk: 4, wind_mph: 58 })],
});

test("the answer comes first and takes the focus", () => {
  render(<TripAnswer trip={makeTrip([calm, windy])} />);

  expect(screen.getByRole("heading", { name: "Take Route 1." })).toHaveFocus();
  const [arrival, drive, worstWeather, reason] = screen.getAllByRole("definition");
  expect(arrival).toHaveTextContent("Mon, Dec 28, 4:00 PM MST");
  expect(drive).toHaveTextContent("9 h, 540 miles");
  expect(worstWeather).toHaveTextContent("Low risk all the way.");
  expect(reason).toHaveTextContent("It has fewer miles of High risk than Route 2");
});

test("a single route is still an answer", () => {
  render(<TripAnswer trip={makeTrip([windy])} />);

  expect(screen.getByRole("heading", { name: "Take Route 1." })).toBeInTheDocument();
  expect(screen.getByText("It is the only truck route we found.")).toBeInTheDocument();
});

test.each([
  [[dangerous], "The only route goes through weather"],
  [[dangerous, dangerous, dangerous], "Every route goes through weather"],
])("says not to go, and recommends nothing", (routes, reason) => {
  render(<TripAnswer trip={makeTrip(routes, { can_travel: false })} />);

  expect(screen.getByRole("heading", { name: "Do not drive this trip." })).toBeInTheDocument();
  expect(screen.getByText(new RegExp(reason))).toBeInTheDocument();
  expect(screen.getByText(/No Travel risk, first near mile 120/)).toBeInTheDocument();
  expect(screen.queryByText(/Take Route/)).not.toBeInTheDocument();
  expect(screen.queryByText("Why this one")).not.toBeInTheDocument();
});
