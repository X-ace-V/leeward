import type { Place, SpacingMiles, TripRequest } from "./api";
import { formatWholeNumber } from "./wording";

const MAX_DAYS_AHEAD = 12;
const MAX_LOAD_LB = 100_000;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** What the driver has filled in so far, as the form fields hold it. */
export type TripDraft = {
  origin: Place | null;
  destination: Place | null;
  /** Local time in the format of a datetime-local input. */
  departure: string;
  load: string;
  spacingMiles: SpacingMiles;
};

export type DraftErrors = Partial<Record<keyof TripDraft, string>>;

type ReadDraft = { request: TripRequest; errors: null } | { request: null; errors: DraftErrors };

export function emptyDraft(now: Date): TripDraft {
  const nextFullHour = new Date(now);
  nextFullHour.setHours(now.getHours() + 1, 0, 0, 0);
  return {
    origin: null,
    destination: null,
    departure: toLocalInputValue(nextFullHour),
    load: "",
    spacingMiles: 25,
  };
}

/** Turns a draft into a request, or explains what is missing. */
export function readDraft(draft: TripDraft, now: Date): ReadDraft {
  const { origin, destination } = draft;
  const departure = new Date(draft.departure);
  const load = loadDigits(draft.load);

  // Added in the order of the form, because the first one gets the focus.
  const errors: DraftErrors = {};
  if (!origin) errors.origin = "Choose a place from the list.";
  if (!destination) errors.destination = "Choose a place from the list.";
  const departureError = checkDeparture(departure, now);
  if (departureError) errors.departure = departureError;
  if (!/^\d+$/.test(load)) {
    errors.load = "Enter a number, like 30,000.";
  } else if (Number(load) < 1 || Number(load) > MAX_LOAD_LB) {
    errors.load = "Enter 1 to 100,000 pounds.";
  }

  if (!origin || !destination || Object.keys(errors).length > 0) {
    return { request: null, errors };
  }
  return {
    request: {
      origin,
      destination,
      departure: departure.toISOString(),
      load_lb: Number(load),
      spacing_miles: draft.spacingMiles,
    },
    errors: null,
  };
}

/** Adds the thousands separators, and leaves text that is not a weight alone. */
export function formatLoad(load: string): string {
  const digits = loadDigits(load);
  return /^\d+$/.test(digits) ? formatWholeNumber(Number(digits)) : load;
}

/** The earliest and latest departure, as limits for a datetime-local input. */
export function departureLimits(now: Date): { min: string; max: string } {
  return { min: toLocalInputValue(now), max: toLocalInputValue(latestDeparture(now)) };
}

const loadDigits = (load: string) => load.replace(/[,\s]/g, "");

function checkDeparture(departure: Date, now: Date): string | undefined {
  if (Number.isNaN(departure.getTime())) return "Choose a date and time.";
  // The input has no seconds, so the current minute still counts as now.
  if (departure.getTime() <= now.getTime() - MINUTE_MS) {
    return "That time has passed.";
  }
  if (departure > latestDeparture(now)) {
    return `Choose a time in the next ${MAX_DAYS_AHEAD} days.`;
  }
}

function latestDeparture(now: Date): Date {
  return new Date(now.getTime() + MAX_DAYS_AHEAD * 24 * HOUR_MS);
}

function toLocalInputValue(date: Date): string {
  const shiftedToLocal = new Date(date.getTime() - date.getTimezoneOffset() * MINUTE_MS);
  return shiftedToLocal.toISOString().slice(0, "YYYY-MM-DDTHH:mm".length);
}
