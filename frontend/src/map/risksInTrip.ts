import type { Risk, Trip } from "../api";
import { RISKS } from "../risk";

/** Every level that the map can show for this trip, on a road or in the haze. Low always counts. */
export function risksInTrip({ routes, heatmap }: Trip): Risk[] {
  const found = new Set<Risk>([
    0,
    ...routes.flatMap(({ checkpoints }) => checkpoints.map(({ risk }) => risk)),
    ...heatmap.points.flatMap(({ risks }) => risks),
  ]);
  return RISKS.filter((risk) => found.has(risk));
}
