import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, test } from "vitest";

import { makeCheckpoint, makeRoute } from "./testTrips";
import { TripRoutes } from "./TripRoutes";

const calm = makeRoute();
const windy = makeRoute({
  duration_seconds: 8 * 3600,
  worst_risk: 2,
  miles_by_risk: [500, 0, 40, 0, 0],
  checkpoints: [makeCheckpoint({ mile: 210, risk: 2, wind_mph: 38 })],
});

function SelectableRoutes() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  return (
    <TripRoutes routes={[calm, windy]} selectedIndex={selectedIndex} onSelect={setSelectedIndex} />
  );
}

beforeEach(() => {
  render(<SelectableRoutes />);
});

test("routes are listed best first, and the arrow keys choose one", async () => {
  const [first, second] = screen.getAllByRole("radio");
  expect(first).toBeChecked();
  expect(second).toHaveAccessibleName(/Route 2.*8 h, 540 miles.*40 miles High, 500 miles Low/);

  await userEvent.click(first!);
  await userEvent.keyboard("{ArrowDown}");
  expect(second).toBeChecked();
});

test("weather checks follow the chosen route and start closed", async () => {
  await userEvent.click(screen.getByRole("radio", { name: /Route 2/ }));

  const summary = screen.getByText("All weather checks on Route 2");
  expect(summary.closest("details")).not.toHaveAttribute("open");
  await userEvent.click(summary);
  const [, check] = within(screen.getByRole("table")).getAllByRole("row");
  expect(check).toHaveTextContent("210Mon, Dec 28, 7:00 AM MSTHighWind 38 mph, no rain, no snow");
});
