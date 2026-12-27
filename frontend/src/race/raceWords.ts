import type { Checkpoint, Route } from "../api";
import { checkpointAtMile, type Drive, truckMile } from "../map/drive";
import { FORECAST_HOURS, type PlayClock, type PlayState } from "../playClock";
import { describeConditions, describeFinish, describeRouteRisk } from "../wording";
import { readableHour, readableStep } from "./readableTime";

/** What a lane says about its truck: the whole route at rest, and one moment while it drives. */
export function describeProgress(
  route: Route,
  routes: Route[],
  drive: Drive,
  { lastArrivalHour }: PlayClock,
  state: PlayState,
): string {
  const { hour } = state;
  // A route that nobody should drive never reads as calm or as the winner.
  if (route.worst_risk === 4 || hour === 0 || hour >= lastArrivalHour) return describeRouteRisk(route);
  if (hour >= drive.arrivalHour) return describeFinish(route, routes);
  return describeConditions(worstCheckpointNow(drive, state, lastArrivalHour));
}

/** While it plays, the words are too slow for every checkpoint, so they tell the worst one just passed. */
function worstCheckpointNow(drive: Drive, state: PlayState, lastArrivalHour: number): Checkpoint {
  const isPlaying = state.status === "playing";
  const from = isPlaying ? readableHour(state, lastArrivalHour) - readableStep(lastArrivalHour) : state.hour;
  const first = checkpointAtMile(drive, truckMile(drive, from));
  const last = checkpointAtMile(drive, truckMile(drive, state.hour));
  return drive.checkpoints
    .slice(drive.checkpoints.indexOf(first), drive.checkpoints.indexOf(last) + 1)
    .reduce((worst, each) => (each.risk > worst.risk ? each : worst));
}

/** A few words beside the time. The arrival of all trucks is not among them, as it is also spoken. */
export function describeMoment({ canTravel, lastArrivalHour }: PlayClock, hour: number): string {
  if (!canTravel) return "Stay parked";
  if (hour === 0) return "Leave";
  if (hour > lastArrivalHour) return "After your trip";
  if (hour > FORECAST_HOURS && hour < lastArrivalHour) return "Weather on the map ends at 48 hours";
  return "";
}
