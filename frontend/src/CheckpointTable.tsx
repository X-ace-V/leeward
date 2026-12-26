import type { Checkpoint } from "./api";
import { RISK_LEVELS } from "./risk";
import { describeWeather, formatTime, formatWholeNumber, routeName } from "./wording";

type CheckpointTableProps = { checkpoints: Checkpoint[]; routeIndex: number };

/** The checkpoints on the map again, for anyone who cannot use the map. */
export function CheckpointTable({ checkpoints, routeIndex }: CheckpointTableProps) {
  return (
    <details className="checkpoints">
      <summary>All weather checks on {routeName(routeIndex)}</summary>
      <table>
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
              <td>{formatTime(checkpoint.eta)}</td>
              <td>{RISK_LEVELS[checkpoint.risk].name}</td>
              <td>{describeWeather(checkpoint)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
