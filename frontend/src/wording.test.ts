import { expect, test } from "vitest";

import type { Badge, Checkpoint, Risk, Route } from "./api";
import { makeCheckpoint, makeRoute } from "./testTrips";
import {
  describeArrival,
  describeBadges,
  describeConditions,
  describeFinish,
  describeMilesByRisk,
  describeRouteRisk,
  describeTimeZone,
  describeWeather,
  describeWeatherBriefly,
  describeWorstWeather,
  formatClockTime,
  formatDuration,
  formatMiles,
  formatSliderTime,
  formatTime,
} from "./wording";

test("times are local and name their zone", () => {
  expect(formatTime("2026-12-28T23:05:00Z")).toBe("Mon, Dec 28, 4:05 PM MST");
});

test.each([
  ["2026-12-28T07:00", "In your time zone, MST"],
  ["2027-03-14T01:59", "In your time zone, MST"],
  ["2027-03-14T03:00", "In your time zone, MDT"],
  ["", "In your time zone"],
])("the zone in force at '%s' is '%s'", (localTime, text) => {
  expect(describeTimeZone(localTime)).toBe(text);
});

test.each([
  [20, "0 min"],
  [35 * 60, "35 min"],
  [2 * 3600, "2 h"],
  [9 * 3600 + 40 * 60, "9 h 40 min"],
  [3599, "1 h"],
])("%i seconds is %s", (seconds, text) => {
  expect(formatDuration(seconds)).toBe(text);
});

test("miles are whole, and one is singular", () => {
  expect(formatMiles(2902.4)).toBe("2,902 miles");
  expect(formatMiles(1.2)).toBe("1 mile");
});

test("miles by risk go worst first, skip empty levels and keep short stretches", () => {
  const route = makeRoute({ miles_by_risk: [500, 0, 39.6, 0.3, 0] });
  expect(describeMilesByRisk(route)).toBe("1 mile Severe, 40 miles High, 500 miles Low");
});

test("weather names wind, rain and snow", () => {
  expect(describeWeather(makeCheckpoint({ wind_mph: 34.6, snow_in_hr: 0.5 }))).toBe(
    "Wind 34.6 mph, no rain, snow 0.5 in/hr",
  );
  expect(describeWeather(makeCheckpoint({ rain_in_hr: 0.12 }))).toBe(
    "Wind 12 mph, rain 0.12 in/hr, no snow",
  );
});

test("the worst weather is the first place at the highest level", () => {
  const checkpoints = [
    makeCheckpoint({ mile: 0, risk: 1 }),
    makeCheckpoint({ mile: 210.4, risk: 2, wind_mph: 38, eta: "2026-12-28T18:15:00Z" }),
    makeCheckpoint({ mile: 235, risk: 2 }),
  ];
  expect(describeWorstWeather(makeRoute({ worst_risk: 2, checkpoints }))).toBe(
    "High risk, first near mile 210 on Mon, Dec 28, 11:15 AM MST. Wind 38 mph, no rain, no snow.",
  );
  expect(describeWorstWeather(makeRoute())).toBe("Low risk all the way.");
});

test.each([
  [2, [340, 50, 159.6, 0, 0], 549.6, "High risk for 160 of 550 miles"],
  [3, [1999.8, 0, 0, 0.2, 0], 2000, "Severe risk for 1 of 2,000 miles"],
  [1, [0.2, 542, 0, 0, 0], 542.2, "Moderate risk for 542 of 542 miles"],
  [1, [0, 542.1, 0, 0, 0], 542.1, "Moderate risk for all 542 miles"],
  [0, [542.1, 0, 0, 0, 0], 542.1, "Low risk for all 542 miles"],
] satisfies [Risk, Route["miles_by_risk"], number, string][])(
  "a route with worst risk %i over %j miles",
  (worst_risk, miles_by_risk, distance_miles, text) => {
    expect(describeRouteRisk(makeRoute({ worst_risk, miles_by_risk, distance_miles }))).toBe(text);
  },
);

test.each([
  [{ risk: 2, cause: "snow", snow_in_hr: 1.2, wind_mph: 30 }, "High risk, snow 1.2 in/hr"],
  [{ risk: 1, cause: "rain", rain_in_hr: 0.12 }, "Moderate risk, rain 0.12 in/hr"],
  [{ risk: 4, cause: "wind", wind_mph: 58 }, "No Travel risk, wind 58 mph"],
  [{ snow_in_hr: 0.02, rain_in_hr: 0.05, wind_mph: 20 }, "Light snow"],
  [{ snow_in_hr: 0.01, rain_in_hr: 0.01, wind_mph: 20 }, "Light rain"],
  [{ rain_in_hr: 0.009, wind_mph: 18 }, "Light wind"],
  [{ wind_mph: 17.9 }, "Calm"],
] satisfies [Partial<Checkpoint>, string][])("conditions %j are '%s'", (weather, text) => {
  expect(describeConditions(makeCheckpoint(weather))).toBe(text);
});

test("the slider's time is short and local", () => {
  expect(formatSliderTime("2026-12-28T14:00:00Z", 0.25)).toBe("Mon 7:15 AM MST");
  expect(formatSliderTime("2026-12-28T14:00:00Z", 48)).toBe("Wed 7:00 AM MST");
});

test("an hour on the slider is a real hour when the clocks change", () => {
  expect(formatSliderTime("2027-03-14T08:00:00Z", 1)).toBe("Sun 3:00 AM MDT");
});

test("a brief description leaves out the weather that there is not", () => {
  expect(describeWeatherBriefly(makeCheckpoint({ snow_in_hr: 0.3 }))).toBe(
    "wind 12 mph, snow 0.3 in/hr",
  );
});

test("the time of the clock is short and local", () => {
  expect(formatClockTime("2026-12-28T14:00:00Z")).toBe("Mon 7:00 AM");
  expect(formatClockTime("2026-12-28T14:00:00Z", 48.25)).toBe("Wed 7:15 AM");
});

test("an hour on the clock is a real hour when the clocks change", () => {
  expect(formatClockTime("2027-03-14T08:00:00Z", 1)).toBe("Sun 3:00 AM");
});

test("an arrival names the weekday only on another day than the departure", () => {
  const departure = "2026-12-28T14:00:00Z";
  expect(describeArrival(departure, "2026-12-29T06:59:00Z", false)).toBe("Arrive 11:59 PM");
  expect(describeArrival(departure, "2026-12-29T07:00:00Z", true)).toBe("Arrived Tue 12:00 AM");
});

test.each([
  [[], ""],
  [["Safest"], "Safest"],
  [["Safest", "Fastest"], "Safest and fastest"],
] satisfies [Badge[], string][])("badges %j read '%s'", (badges, text) => {
  expect(describeBadges(badges)).toBe(text);
});

test.each([
  [[120, 221], ["First to arrive", "1 h 41 min later"]],
  // Both show as 120 minutes, so neither may win.
  [[120.2, 119.8, 125], ["Tied for first", "Tied for first", "5 min later"]],
])("routes of %j minutes finish as %j", (minutes, texts) => {
  const routes = minutes.map((each) => makeRoute({ duration_seconds: each * 60 }));
  expect(routes.map((route) => describeFinish(route, routes))).toEqual(texts);
});
