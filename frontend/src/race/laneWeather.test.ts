import { expect, test } from "vitest";

import type { Checkpoint } from "../api";
import { planDrive } from "../map/drive";
import { makeStraightRoute } from "../testTrips";
import { placeLaneMarks } from "./laneWeather";

/** Four half hours, drawn 100 pixels wide each. The bad weather is from 50 to 250. */
function marksOf(cause: Checkpoint["cause"]) {
  const route = makeStraightRoute([0, 2, 2, 0, 0]);
  route.checkpoints.forEach((checkpoint) => (checkpoint.cause = checkpoint.risk ? cause : null));
  return placeLaneMarks(planDrive(route), (hour) => hour * 200);
}

test("weather stands only above the risky part of the road", () => {
  const marks = marksOf("snow");
  expect(marks.length).toBeGreaterThan(20);
  expect(marks.every(({ x, cause, risk }) => x >= 50 && x <= 250 && cause === "snow" && risk === 2)).toBe(true);
});

test("gusts stand further apart than flakes", () => {
  expect(marksOf("wind").length).toBe(Math.ceil(marksOf("snow").length / 4));
});
