import { expect, test } from "vitest";

import { planDrive } from "../map/drive";
import { makeStraightRoute } from "../testTrips";
import { roofSnowAt, strengthsOf, truckStateAt, weatherAtMile } from "./truckWeather";

const route = makeStraightRoute(Array(21).fill(0));
const snowy = route.checkpoints.map((checkpoint, index) => ({
  ...checkpoint,
  wind_mph: index * 10,
  snow_in_hr: index >= 8 && index <= 12 ? 1.5 : 0,
}));
const drive = planDrive({ ...route, checkpoints: snowy });

test("between two checkpoints the weather changes gently", () => {
  expect(weatherAtMile(drive, 0).wind_mph).toBe(0);
  expect(weatherAtMile(drive, 12.5).wind_mph).toBe(5);
  expect(weatherAtMile(drive, 500).wind_mph).toBe(200);
});

test("wind shows from 18 miles an hour, and rain not in snow", () => {
  const calm = { wind_mph: 18, rain_in_hr: 0, snow_in_hr: 0 };
  expect(strengthsOf(calm)).toEqual({ wind: 0, rain: 0, snow: 0 });
  expect(strengthsOf({ ...calm, wind_mph: 25 }).wind).toBeGreaterThan(0);
  expect(strengthsOf({ ...calm, rain_in_hr: 0.3 }).rain).toBeGreaterThan(0.5);
  expect(strengthsOf({ ...calm, rain_in_hr: 0.3, snow_in_hr: 0.5 }).rain).toBe(0);
});

test("snow gathers on the roof while it falls, and goes again after it", () => {
  const roofAt = (hour: number) => roofSnowAt(drive, hour);
  expect(roofAt(3)).toBe(0);
  expect(roofAt(5)).toBeGreaterThan(roofAt(4.2));
  expect(roofAt(6)).toBeGreaterThan(0.5);
  expect(roofAt(9)).toBe(0);
});

test("nothing changes after the arrival", () => {
  expect(truckStateAt(drive, 30)).toEqual(truckStateAt(drive, drive.arrivalHour));
});
