import type { Badge, Cause, Checkpoint, Route } from "./api";
import { RISK_LEVELS, RISKS } from "./risk";

const timeFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

const sliderTimeFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

const clockTimeFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});

const timeOfDayFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

// Weaker weather than this is not worth a word. A trace of rain or snow does not wet the road.
const LEAST_WIND_MPH = 18;
const LEAST_RAIN_IN_HR = 0.01;
const LEAST_SNOW_IN_HR = 0.02;

export const routeName = (index: number) => `Route ${index + 1}`;

/** In the viewer's own time zone, which the text names. */
export function formatTime(isoTime: string): string {
  return timeFormat.format(new Date(isoTime));
}

/** Takes the value of a datetime-local input, because the zone's name depends on the date. */
export function describeTimeZone(localTime: string): string {
  const time = new Date(localTime);
  if (Number.isNaN(time.getTime())) return "In your time zone";
  return `In your time zone, ${zoneName(time)}`;
}

/** Splits the value of a datetime-local input into friendly text and the zone's short name. */
export function describeDeparture(localTime: string): { time: string; zone: string } | null {
  const time = new Date(localTime);
  if (Number.isNaN(time.getTime())) return null;
  const zone = zoneName(time);
  return { time: timeFormat.format(time).replace(` ${zone}`, ""), zone };
}

function zoneName(time: Date): string {
  return timeFormat.formatToParts(time).find(({ type }) => type === "timeZoneName")!.value;
}

/** Short, as the slider covers two days, and in the viewer's own time zone. */
export function formatSliderTime(departure: string, hour: number): string {
  return sliderTimeFormat.format(new Date(Date.parse(departure) + hour * 3_600_000)).replace(",", "");
}

/** The weekday and the time some hours after the departure, for example "Sun 5:15 PM". */
export function formatClockTime(departure: string, hour = 0): string {
  return formatWeekdayTime(new Date(Date.parse(departure) + hour * 3_600_000));
}

/** For example "Arrive 9:27 PM", with the weekday if it is not the day of the departure. */
export function describeArrival(departure: string, arrival: string, isPast: boolean): string {
  const time = new Date(arrival);
  const isSameDay = new Date(departure).toDateString() === time.toDateString();
  const text = isSameDay ? timeOfDayFormat.format(time) : formatWeekdayTime(time);
  return `${isPast ? "Arrived" : "Arrive"} ${text}`;
}

const formatWeekdayTime = (time: Date) => clockTimeFormat.format(time).replace(",", "");

export function formatDuration(seconds: number): string {
  const minutes = toMinutes(seconds);
  const hours = Math.floor(minutes / 60);
  const parts = [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`];
  return parts.filter(Boolean).join(" ") || "0 min";
}

export function formatWholeNumber(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function formatMiles(miles: number): string {
  const wholeMiles = formatWholeNumber(miles);
  return `${wholeMiles} ${wholeMiles === "1" ? "mile" : "miles"}`;
}

/** For example "12 miles High, 528 miles Low", worst first and without the empty levels. */
export function describeMilesByRisk({ miles_by_risk }: Route): string {
  return [...RISKS]
    .reverse()
    .filter((risk) => miles_by_risk[risk] > 0)
    .map((risk) => `${formatMiles(atLeastOne(miles_by_risk[risk]))} ${RISK_LEVELS[risk].name}`)
    .join(", ");
}

/** The miles at the worst level, for example "High risk for 160 of 550 miles". */
export function describeRouteRisk({ worst_risk, miles_by_risk, distance_miles }: Route): string {
  const isWholeRoute = miles_by_risk.every((miles, risk) => risk === worst_risk || miles === 0);
  const worstMiles = formatWholeNumber(atLeastOne(miles_by_risk[worst_risk]));
  const share = isWholeRoute ? "all" : `${worstMiles} of`;
  return `${RISK_LEVELS[worst_risk].name} risk for ${share} ${formatMiles(distance_miles)}`;
}

/** For example "Safest" or "Safest and fastest". */
export const describeBadges = (badges: Badge[]) =>
  badges.map((badge, index) => (index ? badge.toLowerCase() : badge)).join(" and ");

/** How a route did once its truck has arrived. Counts whole minutes, like the durations on the page. */
export function describeFinish(route: Route, routes: Route[]): string {
  const minutes = routes.map(({ duration_seconds }) => toMinutes(duration_seconds));
  const fewest = Math.min(...minutes);
  const minutesLater = toMinutes(route.duration_seconds) - fewest;
  if (minutesLater > 0) return `${formatDuration(minutesLater * 60)} later`;
  return minutes.filter((each) => each === fewest).length > 1 ? "Tied for first" : "First to arrive";
}

/** What the truck feels here, for example "High risk, snow 1.2 in/hr" or "Light rain". */
export function describeConditions(checkpoint: Checkpoint): string {
  const { risk, cause, wind_mph, rain_in_hr, snow_in_hr } = checkpoint;
  if (cause) return `${RISK_LEVELS[risk].name} risk, ${describeCause(cause, checkpoint)}`;
  if (snow_in_hr >= LEAST_SNOW_IN_HR) return "Light snow";
  if (rain_in_hr >= LEAST_RAIN_IN_HR) return "Light rain";
  return wind_mph >= LEAST_WIND_MPH ? "Light wind" : "Calm";
}

function describeCause(cause: Cause, { wind_mph, rain_in_hr, snow_in_hr }: Checkpoint): string {
  if (cause === "wind") return `wind ${wind_mph} mph`;
  return `${cause} ${cause === "rain" ? rain_in_hr : snow_in_hr} in/hr`;
}

/** Numbers are not rounded here, so that they never seem to contradict the risk level. */
export function describeWeather({ wind_mph, rain_in_hr, snow_in_hr }: Checkpoint): string {
  const rain = rain_in_hr > 0 ? `rain ${rain_in_hr} in/hr` : "no rain";
  const snow = snow_in_hr > 0 ? `snow ${snow_in_hr} in/hr` : "no snow";
  return `Wind ${wind_mph} mph, ${rain}, ${snow}`;
}

/** Names only the weather there is, for example "wind 38 mph, snow 0.3 in/hr". */
export function describeWeatherBriefly({ wind_mph, rain_in_hr, snow_in_hr }: Checkpoint): string {
  const rain = rain_in_hr > 0 && `rain ${rain_in_hr} in/hr`;
  const snow = snow_in_hr > 0 && `snow ${snow_in_hr} in/hr`;
  return [`wind ${wind_mph} mph`, rain, snow].filter(Boolean).join(", ");
}

/** The first place on the route where the weather is at its worst. */
export function describeWorstWeather({ worst_risk, checkpoints }: Route): string {
  const worst = checkpoints.find(({ risk }) => risk === worst_risk);
  if (worst_risk === 0 || !worst) return "Low risk all the way.";
  const place = `${RISK_LEVELS[worst_risk].name} risk, first near mile ${formatWholeNumber(worst.mile)}`;
  return `${place} on ${formatTime(worst.eta)}. ${describeWeather(worst)}.`;
}

/** A short stretch of bad weather must not round away to nothing. */
function atLeastOne(miles: number): number {
  return miles > 0 ? Math.max(1, Math.round(miles)) : 0;
}

const toMinutes = (seconds: number) => Math.round(seconds / 60);
