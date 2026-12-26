import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import type { Risk, Route } from "../api";
import { makeHeatPoint, makeRoute, makeStraightRoute, makeTrip } from "../testTrips";
import { planDrive } from "./drive";
import { TimeCard } from "./TimeCard";

function renderCard(route: Route, hazeRisks: Risk[] = [0]) {
  const heatmap = { start: "2026-12-28T15:00:00Z", points: [makeHeatPoint(40, -100, hazeRisks)] };
  const trip = makeTrip([route], { heatmap });
  render(<TimeCard ref={null} map={null} trip={trip} drive={planDrive(route)} />);
}

const slider = () => screen.getByRole("slider", { name: "Time on your trip" });
const moveTo = (hour: number) => fireEvent.change(slider(), { target: { value: String(hour) } });
const legend = () => screen.queryAllByRole("listitem").map((item) => item.textContent);

test("the slider says the time, risk and weather at the truck", () => {
  renderCard(makeStraightRoute([0, 2, 0]));
  expect(slider()).toHaveAttribute("aria-valuetext", "Mon 7:20 AM MST. Low risk, wind 12 mph");

  moveTo(0.5);
  expect(slider()).toHaveAttribute("aria-valuetext", "Mon 7:50 AM MST. High risk, wind 12 mph");
});

test("after arrival, it speaks of the weather at the truck no more", () => {
  renderCard(makeStraightRoute([0, 2, 3]));
  moveTo(1);

  expect(slider()).toHaveAttribute("aria-valuetext", "Mon 8:20 AM MST. You have arrived");
  expect(screen.getByText("Haze: the weather at this time, after your trip.")).toBeInTheDocument();
  expect(screen.queryByText("Severe risk")).not.toBeInTheDocument();
});

test("arrow keys move by an hour and stop at both ends", async () => {
  renderCard(makeStraightRoute([0, 0]));
  slider().focus();
  await userEvent.keyboard("{ArrowRight}{ArrowUp}{ArrowLeft}");
  expect(slider()).toHaveValue("1");
  await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(slider()).toHaveValue("0");
});

test("a trip of over 48 hours has no arrival on the slider, and says that the haze ends", () => {
  const route = makeStraightRoute([0, 1, 0]);
  route.checkpoints[2]!.eta = "2026-12-31T14:20:00Z";
  renderCard(route);
  expect(screen.queryByText("Arrive")).not.toBeInTheDocument();

  moveTo(48);
  expect(screen.getByText(/^The haze ends here/)).toBeInTheDocument();
  expect(screen.queryByText("You have arrived")).not.toBeInTheDocument();
});

test("the legend has only the levels of the roads and the haze", () => {
  renderCard(makeStraightRoute([0, 2, 0]), [0, 4]);
  expect(legend()).toEqual(["Low", "High", "No Travel"]);
});

test("a calm trip needs one sentence and no legend", () => {
  renderCard(makeRoute());
  expect(legend()).toEqual([]);
  expect(screen.getByText("Low risk everywhere for the next 48 hours.")).toBeInTheDocument();
});
