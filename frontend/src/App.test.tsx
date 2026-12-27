import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";

import { planTrip, searchPlaces, type Trip } from "./api";
import { App } from "./App";
import { makeRoute, makeTrip } from "./testTrips";

vi.mock("./api");
vi.mock("./map/TripMap", () => ({
  default: ({ trip, selectedIndex }: { trip: Trip | null; selectedIndex: number }) => (
    <p>Map shows {trip ? `route ${selectedIndex}` : "no trip"}</p>
  ),
}));

const denver = { name: "Denver, CO", lat: 39.74, lon: -104.98 };
const omaha = { name: "Omaha, NE", lat: 41.26, lon: -95.93 };
const trip = makeTrip([makeRoute(), makeRoute()]);
const CHOOSE_A_PLACE = "Type a city, then pick it.";
const LOOKING = "Looking for the safest road for you.";

const roadWords = () => document.querySelector(".endless-road")?.textContent;
const submitButton = () => screen.getByRole("button", { name: "Find safest route" });

async function choosePlace(label: string, name: string) {
  await userEvent.type(screen.getByLabelText(label), name);
  await userEvent.click(await screen.findByRole("option", { name }));
}

async function search() {
  await fillInTrip();
  await userEvent.click(submitButton());
}

async function fillInTrip() {
  await choosePlace("Where from?", "Denver, CO");
  await choosePlace("Where to?", "Omaha, NE");
  await userEvent.type(screen.getByLabelText("How heavy is your load?"), "42,000");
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

test("starts with the questions and no map", () => {
  expect(screen.getByRole("heading", { name: "Leeward" })).toBeInTheDocument();
  expect(submitButton()).toBeVisible();
  expect(screen.queryByText(/Map shows/)).not.toBeInTheDocument();
});

test("keeps the same scene in view until the answer comes", async () => {
  const scene = document.querySelector(".scene");
  expect(scene).toBeInTheDocument();
  let answer!: (trip: Trip) => void;
  vi.mocked(planTrip).mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await search();
  expect(document.querySelector(".scene")).toBe(scene);

  answer(trip);
  await screen.findByRole("heading", { name: "Take Route 1." });
  expect(document.querySelector(".scene")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Leeward" })).not.toHaveClass("visually-hidden");
});

test("sends the trip, with the default departure in UTC", async () => {
  vi.mocked(planTrip).mockResolvedValue(trip);
  await search();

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
  await userEvent.selectOptions(screen.getByLabelText(/Check the weather every/), "5 miles");
  await userEvent.click(submitButton());

  expect(planTrip).toHaveBeenCalledWith(
    expect.objectContaining({ departure: "2026-12-28T14:00:00.000Z", spacing_miles: 5 }),
  );
});

test("shows the chosen departure in words until the keyboard edits it", async () => {
  const departure = screen.getByLabelText("When are you leaving?");
  expect(screen.getByText("Sat, Dec 26, 4:00 PM")).toBeInTheDocument();
  fireEvent.change(departure, { target: { value: "" } });
  expect(screen.getByText("Pick a day and time")).toBeInTheDocument();

  screen.getByLabelText("Where to?").focus();
  await userEvent.tab();
  expect(departure).toHaveFocus();
  expect(screen.queryByText("Pick a day and time")).not.toBeInTheDocument();
  await userEvent.tab();
  expect(screen.getByText("Pick a day and time")).toBeInTheDocument();
});

test("a click on the departure opens the browser's picker", async () => {
  const departure = screen.getByLabelText<HTMLInputElement>("When are you leaving?");
  departure.showPicker = vi.fn();
  await userEvent.click(departure);
  expect(departure.showPicker).toHaveBeenCalledOnce();
});

test("adds the thousands separator to the weight after typing", async () => {
  const load = screen.getByLabelText("How heavy is your load?");
  await userEvent.type(load, "42000");
  expect(load).toHaveValue("42000");
  await userEvent.tab();
  expect(load).toHaveValue("42,000");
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
  expect(screen.getByLabelText("How heavy is your load?")).toHaveAccessibleDescription(
    "Enter a number, like 30,000. In pounds",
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

test("shows the road between the two places while it searches, and searches once", async () => {
  let answer!: (trip: Trip) => void;
  vi.mocked(planTrip).mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await fillInTrip();
  const status = document.querySelector(".search-status");
  expect(status).toBeEmptyDOMElement();
  await userEvent.dblClick(submitButton());

  expect(status).toHaveTextContent(LOOKING);
  expect(roadWords()).toBe("Denver, CO to Omaha, NE");
  expect(screen.getByLabelText("Where from?")).not.toBeVisible();
  expect(planTrip).toHaveBeenCalledOnce();

  answer(trip);
  expect(await screen.findByRole("heading", { name: "Take Route 1." })).toHaveFocus();
  expect(status).toBeEmptyDOMElement();
});

test("sends one search for two presses while the form starts to fold", async () => {
  let fold!: () => void;
  const startViewTransition = (change: () => void) => ({
    ready: Promise.resolve(),
    finished: new Promise<void>((resolve) => {
      fold = () => {
        change();
        resolve();
      };
    }),
  });
  Object.assign(document, { startViewTransition });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  onTestFinished(() => {
    Reflect.deleteProperty(document, "startViewTransition");
    vi.unstubAllGlobals();
  });
  vi.mocked(planTrip).mockResolvedValue(trip);
  await fillInTrip();
  await userEvent.dblClick(submitButton());

  expect(submitButton()).toBeVisible();
  expect(planTrip).toHaveBeenCalledOnce();
  act(() => fold());
  expect(screen.getByText(LOOKING)).toBeVisible();
});

test("shows the answer and the map, with the questions as one line", async () => {
  vi.mocked(planTrip).mockResolvedValue(trip);
  await search();

  expect(await screen.findByText("Map shows route 0")).toBeInTheDocument();
  expect(screen.getByText("Denver, CO to Omaha, NE").closest("p")).toHaveTextContent(
    "Denver, CO to Omaha, NE Sat, Dec 26, 4:00 PM MST, 42,000 lb",
  );
  expect(screen.getByLabelText("Where from?")).not.toBeVisible();
});

test("Edit opens the form with every answer kept, ready for another search", async () => {
  vi.mocked(planTrip).mockResolvedValue(trip);
  await search();
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));

  expect(screen.getByLabelText("Where from?")).toHaveFocus();
  expect(screen.getByLabelText("Where from?")).toHaveValue("Denver, CO");
  expect(screen.getByLabelText("Where to?")).toHaveValue("Omaha, NE");
  expect(screen.getByLabelText("When are you leaving?")).toHaveValue("2026-12-26T16:00");
  const load = screen.getByLabelText("How heavy is your load?");
  expect(load).toHaveValue("42,000");

  expect(screen.getByRole("heading", { name: "Take Route 1." })).toBeInTheDocument();
  await userEvent.clear(load);
  expect(screen.queryByRole("heading", { name: "Take Route 1." })).not.toBeInTheDocument();
  expect(screen.getByText("Map shows no trip")).toBeInTheDocument();
  await userEvent.type(load, "30,000{Enter}");
  expect(await screen.findByText(/30,000 lb/)).toBeInTheDocument();
  expect(planTrip).toHaveBeenLastCalledWith(expect.objectContaining({ load_lb: 30000 }));
});

test("a failed first search stays on the first page, and clears on the next try", async () => {
  vi.mocked(planTrip).mockRejectedValueOnce(new Error("No truck route exists."));
  await search();
  expect(await screen.findByRole("alert")).toHaveTextContent("No truck route exists.");
  expect(submitButton()).toHaveFocus();
  expect(screen.getByLabelText("Where from?")).toHaveValue("Denver, CO");
  expect(screen.getByLabelText("How heavy is your load?")).toHaveValue("42,000");
  expect(screen.queryByText(/Map shows/)).not.toBeInTheDocument();

  vi.mocked(planTrip).mockResolvedValue(trip);
  await userEvent.click(submitButton());
  expect(await screen.findByRole("heading", { name: "Take Route 1." })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("a failed later search shows beside the open form, without the old answer", async () => {
  vi.mocked(planTrip).mockResolvedValueOnce(trip);
  await search();
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  vi.mocked(planTrip).mockRejectedValue(new Error("No truck route exists."));
  await userEvent.click(submitButton());

  expect(await screen.findByRole("alert")).toHaveTextContent("No truck route exists.");
  expect(screen.getByLabelText("Where from?")).toBeVisible();
  expect(screen.getByText(/Map shows/)).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Take Route 1." })).not.toBeInTheDocument();
});

test("a later search shows the road again, and an empty map instead of the old answer", async () => {
  vi.mocked(planTrip).mockResolvedValueOnce(trip);
  await search();
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  vi.mocked(planTrip).mockReturnValue(new Promise(() => {}));
  await userEvent.click(submitButton());

  expect(screen.getByText(LOOKING)).toBeVisible();
  expect(roadWords()).toBe("Denver, CO to Omaha, NE");
  expect(screen.getByLabelText("Where from?")).not.toBeVisible();
  expect(screen.queryByRole("heading", { name: "Take Route 1." })).not.toBeInTheDocument();
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  expect(screen.getByText("Map shows no trip")).toBeInTheDocument();
});

test("a chosen route shows on the map, until the next search", async () => {
  vi.mocked(planTrip).mockResolvedValue(trip);
  await search();
  await userEvent.click(await screen.findByRole("radio", { name: /Route 2/ }));
  expect(await screen.findByText("Map shows route 1")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Edit" }));
  await userEvent.click(submitButton());
  expect(await screen.findByRole("radio", { name: /Route 1/ })).toBeChecked();
  expect(screen.getByText("Map shows route 0")).toBeInTheDocument();
});
