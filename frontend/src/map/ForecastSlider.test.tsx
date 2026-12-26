import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MapLibreMap } from "maplibre-gl";
import { expect, test, vi } from "vitest";

import { makeRoute, makeTrip } from "../testTrips";
import { ForecastSlider } from "./ForecastSlider";
import { showHeat } from "./heatLayer";

vi.mock("./heatLayer");

const map = {} as MapLibreMap;
const forecastSlider = () => <ForecastSlider map={map} trip={makeTrip([makeRoute()])} />;
const slider = () => screen.getByRole("slider", { name: "Forecast time" });
const shownHour = () => vi.mocked(showHeat).mock.lastCall![3];

test("starts when the truck leaves and covers 48 hours", () => {
  render(forecastSlider());

  expect(slider()).toHaveValue("0");
  expect(slider()).toHaveAttribute("min", "0");
  expect(slider()).toHaveAttribute("max", "48");
  expect(slider()).toHaveAttribute(
    "aria-valuetext",
    "Weather risk when you leave, Mon, Dec 28, 7:00 AM MST",
  );
  expect(slider()).toHaveAccessibleDescription(/Shading shows the weather along every route/);
  expect(shownHour()).toBe(0);
});

test("moving it shows the new hour in words, in local time and on the map", async () => {
  render(forecastSlider());
  await userEvent.tab();
  expect(slider()).toHaveFocus();
  // jsdom does not move a range input with the arrow keys, so this is the change they cause.
  fireEvent.change(slider(), { target: { value: "2" } });

  expect(screen.getByText("Weather risk 2 hours after you leave")).toBeInTheDocument();
  expect(screen.getByText("Mon, Dec 28, 9:00 AM MST")).toBeInTheDocument();
  expect(shownHour()).toBe(2);
});
