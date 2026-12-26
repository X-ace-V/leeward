import { describe, expect, test } from "vitest";

import type { Route } from "./api";
import { makeCheckpoint, makeRoute } from "./testTrips";
import {
  describeForecastHour,
  describeMilesByRisk,
  describeTimeZone,
  describeWeather,
  describeWeatherBriefly,
  describeWorstWeather,
  explainChoice,
  formatDuration,
  formatForecastTime,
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

describe("why a route was chosen", () => {
  const explain = (best: Partial<Route>, next: Partial<Route>) =>
    explainChoice([makeRoute(best), makeRoute(next)]);

  test("there was only one", () => {
    expect(explainChoice([makeRoute()])).toBe("It is the only truck route we found.");
  });

  test.each([
    ["No Travel", [0, 0, 0, 9, 0], [0, 0, 0, 0, 0.2], "0 instead of 1"],
    ["Severe", [0, 0, 80, 5, 0], [0, 0, 0, 25, 0], "5 instead of 25"],
    ["High", [0, 90, 12, 5, 0], [0, 0, 40, 5, 0], "12 instead of 40"],
  ] as const)("fewer miles of %s risk", (name, best, next, numbers) => {
    expect(explain({ miles_by_risk: [...best] }, { miles_by_risk: [...next] })).toBe(
      `It has fewer miles of ${name} risk than Route 2, the next best: ${numbers}.`,
    );
  });

  test("lower average risk, even if slower", () => {
    const best = { average_risk: 0.2, duration_seconds: 40_000 };
    expect(explain(best, { average_risk: 0.4 })).toMatch(/^It has a lower average risk/);
  });

  test("faster, when the risk only differs by a hair", () => {
    const next = { average_risk: 0.2, duration_seconds: 9 * 3600 + 25 * 60 };
    expect(explain({ average_risk: 0.24 }, next)).toBe(
      "It is 25 min faster than Route 2, the next best, and the weather risk is about the same.",
    );
  });

  test("a tie", () => {
    expect(explain({}, {})).toMatch(/^Route 2 is just as good/);
  });
});

test.each([
  [0, "Weather risk when you leave"],
  [1, "Weather risk 1 hour after you leave"],
  [12, "Weather risk 12 hours after you leave"],
])("hour %i of the forecast is described in words", (hour, words) => {
  expect(describeForecastHour(hour)).toBe(words);
});

test("a forecast hour is shown in local time", () => {
  expect(formatForecastTime("2026-12-28T14:00:00Z", 0)).toBe("Mon, Dec 28, 7:00 AM MST");
  expect(formatForecastTime("2026-12-28T14:00:00Z", 48)).toBe("Wed, Dec 30, 7:00 AM MST");
});

test("a forecast hour is a real hour later when the clocks change", () => {
  expect(formatForecastTime("2027-03-14T08:00:00Z", 1)).toBe("Sun, Mar 14, 3:00 AM MDT");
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
