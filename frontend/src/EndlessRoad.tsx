import { TRUCK_ICON } from "./truckIcon";

/** One more than fits on the widest page, as one always drives in while another drives out. */
const TRUCKS = 7;
const HUB = { radius: 0.62, offCentre: 1.35 };

type EndlessRoadProps = { from: string; to: string };

/** Takes the place of the form during a search: trucks on a straight road without an end. */
export function EndlessRoad({ from, to }: EndlessRoadProps) {
  return (
    <div className="endless-road">
      <div className="road-view" aria-hidden="true">
        <div className="convoy">
          {Array.from({ length: TRUCKS }, (_, index) => (
            <SmallTruck key={index} />
          ))}
        </div>
        <div className="lane-marks" />
      </div>
      <p>
        {from} <span>to</span> {to}
      </p>
    </div>
  );
}

function SmallTruck() {
  const { viewBox, body, lineWidth, window, wheels, wheelGap, axles, axleY } = TRUCK_ICON;
  return (
    <svg viewBox={viewBox}>
      <g className="truck-body">
        <path d={body} strokeWidth={lineWidth} />
        <path className="truck-window" d={window} />
      </g>
      <path className="truck-wheels" d={wheels} strokeWidth={wheelGap} />
      {axles.map((x) => (
        <circle
          key={x}
          className="truck-hub"
          cx={x + HUB.offCentre}
          cy={axleY}
          r={HUB.radius}
          style={{ transformOrigin: `${x}px ${axleY}px` }}
        />
      ))}
    </svg>
  );
}
