import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { makeRoute, makeTrip } from "./testTrips";
import { TripAnswer } from "./TripAnswer";

test("the answer and its reason come first, and the answer takes the focus", () => {
  render(<TripAnswer trip={makeTrip([makeRoute()])} />);

  expect(screen.getByRole("heading", { name: "Take Route 1." })).toHaveFocus();
  expect(screen.getByText("It is the fastest.")).toBeInTheDocument();
});

test("says not to go, and recommends nothing", () => {
  const reason = "Every route goes through weather that is too dangerous.";
  render(<TripAnswer trip={makeTrip([makeRoute()], { can_travel: false, reason })} />);

  expect(screen.getByRole("heading", { name: "Do not drive this trip." })).toBeInTheDocument();
  expect(screen.getByText(reason)).toBeInTheDocument();
  expect(screen.queryByText(/Take Route/)).not.toBeInTheDocument();
});
