import type { Checkpoint, Risk, Route } from "./api";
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

/** The slider counts from the start of the forecast, which is when the truck leaves. */
export function describeForecastHour(hour: number): string {
  if (hour === 0) return "Weather risk when you leave";
  return `Weather risk ${hour} ${hour === 1 ? "hour" : "hours"} after you leave`;
}

export function formatForecastTime(start: string, hour: number): string {
  const time = new Date(start);
  time.setUTCHours(time.getUTCHours() + hour);
  return formatTime(time.toISOString());
}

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

/**
 * Compares the best route with the next one, in the order the server ranks them.
 * It names the next best route only, because a lower one can win on a later rule.
 */
export function explainChoice([best, next]: Route[]): string {
  if (!best || !next) return "It is the only truck route we found.";

  const decidingRisk = ([4, 3, 2] as const).find(
    (risk) => rankedMiles(best, risk) < rankedMiles(next, risk),
  );
  if (decidingRisk) {
    const [fewer, more] = [best, next].map((route) =>
      formatWholeNumber(rankedMiles(route, decidingRisk)),
    );
    const { name } = RISK_LEVELS[decidingRisk];
    return `It has fewer miles of ${name} risk than Route 2, the next best: ${fewer} instead of ${more}.`;
  }
  if (toTenths(best.average_risk) < toTenths(next.average_risk)) {
    return "It has a lower average risk than Route 2, the next best, and no more miles of High or Severe risk.";
  }
  const minutesSaved = toMinutes(next.duration_seconds) - toMinutes(best.duration_seconds);
  if (minutesSaved > 0) {
    const timeSaved = formatDuration(minutesSaved * 60);
    return `It is ${timeSaved} faster than Route 2, the next best, and the weather risk is about the same.`;
  }
  return "Route 2 is just as good: the weather risk and driving time are about the same.";
}

/** Rounded as the server does for ranking, so the explanation matches the order. */
function rankedMiles(route: Route, risk: Risk): number {
  const miles = route.miles_by_risk[risk];
  return risk >= 3 ? atLeastOne(miles) : Math.round(miles);
}

/** A short stretch of bad weather must not round away to nothing. */
function atLeastOne(miles: number): number {
  return miles > 0 ? Math.max(1, Math.round(miles)) : 0;
}

const toTenths = (risk: number) => Math.round(risk * 10);
const toMinutes = (seconds: number) => Math.round(seconds / 60);
