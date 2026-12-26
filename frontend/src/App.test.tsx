import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { planTrip, searchPlaces, type Trip } from "./api";
import { App } from "./App";
import { makeRoute, makeTrip } from "./testTrips";

vi.mock("./api");
vi.mock("./map/TripMap", () => ({
  default: ({ selectedIndex }: { selectedIndex: number }) => <p>Map shows route {selectedIndex}</p>,
}));

const denver = { name: "Denver, CO", lat: 39.74, lon: -104.98 };
const omaha = { name: "Omaha, NE", lat: 41.26, lon: -95.93 };
const trip = makeTrip([makeRoute(), makeRoute()]);
const CHOOSE_A_PLACE = "Type a place, then choose it from the list.";

const submitButton = () => screen.getByRole("button", { name: "Find safest route" });

async function choosePlace(label: string, name: string) {
  await userEvent.type(screen.getByLabelText(label), name);
  await userEvent.click(await screen.findByRole("option", { name }));
}

async function fillInTrip() {
  await choosePlace("Where from?", "Denver, CO");
  await choosePlace("Where to?", "Omaha, NE");
  await userEvent.type(screen.getByLabelText("How heavy is your load, in pounds?"), "42,000");
}

beforeEach(() => {
  // Only the clock is fixed; timers stay real so typing works as usual.
  vi.useFakeTimers({ now: new Date("2026-12-26T15:23:40"), toFake: ["Date"] });
  vi.mocked(planTrip).mockReset();
  vi.mocked(searchPlaces)
    .mockReset()
    .mockImplementation(async (query) => [denver, omaha].filter(({ name }) => name === query));
  render(<App />);
  return () => vi.useRealTimers();
});

test("sends the trip, with the default departure in UTC", async () => {
  vi.mocked(planTrip).mockResolvedValue(trip);
  await fillInTrip();
  await userEvent.click(submitButton());

  expect(planTrip).toHaveBeenCalledExactlyOnceWith({
    origin: denver,
    destination: omaha,
    departure: "2026-12-26T23:00:00.000Z",
    load_lb: 42000,
    spacing_miles: 25,
  });
  expect(await screen.findByRole("heading", { name: "Take Route 1." })).toBeInTheDocument();
});

test("sends a changed departure and spacing", async () => {
  vi.mocked(planTrip).mockResolvedValue(trip);
  await fillInTrip();
  fireEvent.change(screen.getByLabelText("When are you leaving?"), {
    target: { value: "2026-12-28T07:00" },
  });
  await userEvent.selectOptions(screen.getByLabelText(/Check the weather every/), "10 miles");
  await userEvent.click(submitButton());

  expect(planTrip).toHaveBeenCalledWith(
    expect.objectContaining({ departure: "2026-12-28T14:00:00.000Z", spacing_miles: 10 }),
  );
});

test("names the time zone of the chosen departure", () => {
  const departure = screen.getByLabelText("When are you leaving?");
  expect(departure).toHaveAccessibleDescription("In your time zone, MST");

  fireEvent.change(departure, { target: { value: "2027-07-01T07:00" } });
  expect(departure).toHaveAccessibleDescription("In your time zone, MDT");
});

test("explains each missing answer and moves to the first", async () => {
  fireEvent.change(screen.getByLabelText("When are you leaving?"), { target: { value: "" } });
  await userEvent.click(submitButton());

  const origin = screen.getByLabelText("Where from?");
  expect(origin).toHaveFocus();
  expect(origin).toBeInvalid();
  expect(origin).toHaveAccessibleDescription(CHOOSE_A_PLACE);
  expect(screen.getByLabelText("Where to?")).toHaveAccessibleDescription(CHOOSE_A_PLACE);
  expect(screen.getByLabelText("When are you leaving?")).toHaveAccessibleDescription(
    "Choose a date and time. In your time zone",
  );
  expect(screen.getByLabelText("How heavy is your load, in pounds?")).toHaveAccessibleDescription(
    "Enter the weight as a number, like 30,000.",
  );
  expect(planTrip).not.toHaveBeenCalled();
});

test("typing a place without choosing it offers the list again", async () => {
  await userEvent.type(screen.getByLabelText("Where from?"), "Denver, CO");
  await screen.findByRole("option", { name: "Denver, CO" });
  await userEvent.click(submitButton());

  expect(screen.getByLabelText("Where from?")).toHaveAccessibleDescription(CHOOSE_A_PLACE);
  await userEvent.click(screen.getByRole("option", { name: "Denver, CO" }));
  expect(screen.getByLabelText("Where from?")).toBeValid();
});

test("the button waits and says what is happening", async () => {
  let answer!: (trip: Trip) => void;
  vi.mocked(planTrip).mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await fillInTrip();
  await userEvent.click(submitButton());

  expect(screen.getByRole("button", { name: "Checking routes and weather…" })).toBeDisabled();
  answer(trip);
  expect(await screen.findByRole("button", { name: "Find safest route" })).toBeEnabled();
});

test("shows a failure, and clears it on the next try", async () => {
  vi.mocked(planTrip).mockRejectedValueOnce(new Error("No truck route exists."));
  await fillInTrip();
  await userEvent.click(submitButton());
  expect(await screen.findByRole("alert")).toHaveTextContent("No truck route exists.");

  vi.mocked(planTrip).mockResolvedValue(trip);
  await userEvent.click(submitButton());
  expect(await screen.findByRole("heading", { name: "Take Route 1." })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("a chosen route shows on the map, until the next search", async () => {
  vi.mocked(planTrip).mockResolvedValue(trip);
  await fillInTrip();
  await userEvent.click(submitButton());
  await userEvent.click(await screen.findByRole("radio", { name: /Route 2/ }));
  expect(await screen.findByText("Map shows route 1")).toBeInTheDocument();

  await userEvent.click(submitButton());
  expect(await screen.findByRole("radio", { name: /Route 1/ })).toBeChecked();
  expect(screen.getByText("Map shows route 0")).toBeInTheDocument();
});
