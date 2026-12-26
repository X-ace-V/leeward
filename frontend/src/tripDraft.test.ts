import { describe, expect, test } from "vitest";

import { departureLimits, emptyDraft, formatLoad, readDraft, type TripDraft } from "./tripDraft";

// The tests run in Denver, seven hours behind UTC in winter.
const now = new Date("2026-12-26T15:23:40");
const denver = { name: "Denver, CO", lat: 39.74, lon: -104.98 };
const omaha = { name: "Omaha, NE", lat: 41.26, lon: -95.93 };
const draft: TripDraft = {
  origin: denver,
  destination: omaha,
  departure: "2026-12-28T07:00",
  load: "30,000",
  spacingMiles: 10,
};

test("a new draft leaves at the next full hour, checking every 25 miles", () => {
  expect(emptyDraft(now)).toMatchObject({ departure: "2026-12-26T16:00", spacingMiles: 25 });
});

test("the next full hour can fall on the next day", () => {
  expect(emptyDraft(new Date("2026-12-26T23:30")).departure).toBe("2026-12-27T00:00");
});

test("the limits run from now to 12 days ahead, in local time", () => {
  expect(departureLimits(now)).toEqual({ min: "2026-12-26T15:23", max: "2027-01-07T15:23" });
});

test("a complete draft becomes a request in UTC", () => {
  expect(readDraft(draft, now).request).toEqual({
    origin: denver,
    destination: omaha,
    departure: "2026-12-28T14:00:00.000Z",
    load_lb: 30000,
    spacing_miles: 10,
  });
});

describe("departure", () => {
  const errorFor = (departure: string) => readDraft({ ...draft, departure }, now).errors?.departure;

  test.each([
    ["", "Choose a date and time."],
    ["2026-12-26T15:22", "That time has passed."],
    ["2027-01-07T15:24", "Choose a time in the next 12 days."],
  ])("%j is refused", (departure, message) => {
    expect(errorFor(departure)).toBe(message);
  });

  test.each(["2026-12-26T15:23", "2027-01-07T15:23"])("%s is allowed", (departure) => {
    expect(errorFor(departure)).toBeUndefined();
  });
});

describe("load", () => {
  test.each([
    ["42000", "42,000"],
    ["4,2000", "42,000"],
    ["", ""],
    ["15 tons", "15 tons"],
  ])("%j is shown as %j", (load, shown) => {
    expect(formatLoad(load)).toBe(shown);
  });

  test.each(["", "heavy", "-5", "15 tons"])("%j is refused", (load) => {
    expect(readDraft({ ...draft, load }, now).errors).toEqual({
      load: "Enter a number, like 30,000.",
    });
  });

  test.each(["0", "100,001"])("%j is out of range", (load) => {
    expect(readDraft({ ...draft, load }, now).errors).toEqual({
      load: "Enter 1 to 100,000 pounds.",
    });
  });

  test.each(["1", "100,000"])("%j is allowed", (load) => {
    expect(readDraft({ ...draft, load }, now).errors).toBeNull();
  });
});
