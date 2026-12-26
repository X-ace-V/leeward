import type { Route } from "../api";
import { checkpointAtMile, type Drive, truckMile } from "../map/drive";
import { FORECAST_HOURS, type PlayClock, type PlayState } from "../playClock";
import { describeConditions, describeFinish, describeRouteRisk } from "../wording";
import { readableHour } from "./readableTime";

/** What a lane says about its truck: the whole route at rest, and one moment while it drives. */
export function describeProgress(
  route: Route,
  routes: Route[],
  drive: Drive,
  { canTravel, lastArrivalHour }: PlayClock,
  state: PlayState,
): string {
  const { hour } = state;
  if (!canTravel || hour === 0 || hour >= lastArrivalHour) return describeRouteRisk(route);
  if (hour >= drive.arrivalHour) return describeFinish(route, routes);
  const mile = truckMile(drive, readableHour(state, lastArrivalHour));
  return describeConditions(checkpointAtMile(drive, mile));
}

/** A few words beside the time. The arrival of all trucks is not among them, as it is also spoken. */
export function describeMoment({ canTravel, lastArrivalHour }: PlayClock, hour: number): string {
  if (!canTravel) return "Stay parked";
  if (hour === 0) return "Leave";
  if (hour > lastArrivalHour) return "After your trip";
  if (hour > FORECAST_HOURS && hour < lastArrivalHour) return "Weather on the map ends at 48 hours";
  return "";
}
