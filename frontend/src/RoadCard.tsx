import { TRUCK_ICON } from "./truckIcon";

/** Three ways between the same two towns, drawn from left to right in a box of 400 by 108. */
const ROADS = [
  "M12 58 C70 58 80 20 148 20 S262 44 302 34 S352 58 388 58",
  "M12 58 C70 58 100 66 160 56 S250 66 300 60 S360 58 388 58",
  "M12 58 C50 58 72 96 142 96 S232 84 286 92 S352 58 388 58",
];

type RoadCardProps = { from: string; to: string };

/** Takes the place of the form during a search: a small truck tries one road after another. */
export function RoadCard({ from, to }: RoadCardProps) {
  return (
    <div className="road-card">
      <svg viewBox="0 0 400 108" aria-hidden="true">
        {ROADS.map((road) => (
          <path key={road} className="road" d={road} />
        ))}
        {ROADS.map((road) => (
          <g key={road} className="attempt">
            {/* The length is given as 100, so that the style sheet can count in percent. */}
            <path className="trail" d={road} pathLength={100} />
            <g className="small-truck" style={{ offsetPath: `path("${road}")` }}>
              <SmallTruck />
            </g>
          </g>
        ))}
        <circle className="town" cx="12" cy="58" r="4.5" />
        <circle className="town" cx="388" cy="58" r="4.5" />
      </svg>
      <span>{from}</span>
      <span>{to}</span>
    </div>
  );
}

/** Stands with the middle of its wheels at (0, 0). */
function SmallTruck() {
  const { body, lineWidth, window, wheels, wheelGap } = TRUCK_ICON;
  return (
    <g transform="translate(-28 -24)">
      <path className="truck-body" d={body} strokeWidth={lineWidth} />
      <path d={window} />
      <path className="truck-wheels" d={wheels} strokeWidth={wheelGap} />
    </g>
  );
}
