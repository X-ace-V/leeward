import type { Checkpoint, SpacingMiles } from "../api";
import { RISK_LEVELS } from "../risk";
import { describeWeather, formatClockTime, formatWholeNumber, routeName } from "../wording";

type CheckpointTableProps = {
  checkpoints: Checkpoint[];
  routeIndex: number;
  spacingMiles: SpacingMiles;
};

/** The checkpoints on the map again, for anyone who cannot use the map. */
export function CheckpointTable({
  checkpoints,
  routeIndex,
  spacingMiles,
}: CheckpointTableProps) {
  return (
    <details className="checkpoints">
      <summary>Weather checks every {spacingMiles} miles</summary>
      <table>
        <caption>{routeName(routeIndex)}</caption>
        <thead>
          <tr>
            <th scope="col">Mile</th>
            <th scope="col">Time</th>
            <th scope="col">Risk</th>
            <th scope="col">Weather</th>
          </tr>
        </thead>
        <tbody>
          {checkpoints.map((checkpoint) => (
            <tr key={checkpoint.mile}>
              <td>{formatWholeNumber(checkpoint.mile)}</td>
              <td>{formatClockTime(checkpoint.eta)}</td>
              <td>{RISK_LEVELS[checkpoint.risk].name}</td>
              <td>{describeWeather(checkpoint)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
