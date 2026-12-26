import { expect, test, vi } from "vitest";

import { planTrip, searchPlaces, type TripRequest } from "./api";

const FALLBACK_ERROR = "Something went wrong. Check your connection and try again.";
const signal = new AbortController().signal;

function mockFetch(response: Response) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(response);
}

test("searches places with the query escaped", async () => {
  const denver = { name: "Denver, CO", lat: 39.74, lon: -104.98 };
  const fetch = mockFetch(Response.json({ places: [denver] }));

  expect(await searchPlaces("5th & Main", signal)).toEqual([denver]);
  expect(fetch).toHaveBeenCalledWith("/api/places?q=5th+%26+Main", { signal });
});

test("posts the trip as JSON", async () => {
  const request: TripRequest = {
    origin: { name: "Denver, CO", lat: 39.74, lon: -104.98 },
    destination: { name: "Omaha, NE", lat: 41.26, lon: -95.93 },
    departure: "2026-12-28T14:00:00.000Z",
    load_lb: 30000,
    spacing_miles: 25,
  };
  const trip = { can_travel: true, routes: [], heatmap: { start: "", points: [] } };
  const fetch = mockFetch(Response.json(trip));

  expect(await planTrip(request)).toEqual(trip);
  const [url, init] = fetch.mock.calls[0]!;
  expect(url).toBe("/api/trips");
  expect(init).toMatchObject({
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  expect(JSON.parse(init!.body as string)).toEqual(request);
});

test("gives up on a trip that never gets an answer", async () => {
  const giveUp = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(giveUp.signal);
  vi.spyOn(globalThis, "fetch").mockImplementation(
    (_, init) => new Promise((_, reject) => init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason))),
  );
  const answer = planTrip({} as TripRequest);
  giveUp.abort();
  await expect(answer).rejects.toThrow(FALLBACK_ERROR);
});

test("passes on the server's own error sentence", async () => {
  mockFetch(Response.json({ error: "No truck route exists." }, { status: 422 }));
  await expect(searchPlaces("x", signal)).rejects.toThrow("No truck route exists.");
});

test("falls back when an error has no sentence", async () => {
  for (const body of [{}, null, { error: { code: "504" } }]) {
    mockFetch(Response.json(body, { status: 500 }));
    await expect(searchPlaces("x", signal)).rejects.toThrow(FALLBACK_ERROR);
  }
});

test("falls back when the reply is not JSON", async () => {
  mockFetch(new Response("<h1>Bad gateway</h1>", { status: 502 }));
  await expect(searchPlaces("x", signal)).rejects.toThrow(FALLBACK_ERROR);
});

test("falls back when the server is unreachable", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
  await expect(searchPlaces("x", signal)).rejects.toThrow(FALLBACK_ERROR);
});
