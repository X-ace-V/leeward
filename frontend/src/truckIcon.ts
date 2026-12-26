const WHEEL_RADIUS = 3.1;
const WIDTH = 56;
const GROUND = 24;
const AXLES = [7, 14, 30, 37, 49];

const wheelAt = (x: number) =>
  `M${x - WHEEL_RADIUS} ${GROUND - WHEEL_RADIUS}` +
  `a${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 1 0 ${2 * WHEEL_RADIUS} 0` +
  `a${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 1 0 ${-2 * WHEEL_RADIUS} 0Z`;

/**
 * The small truck, seen from the side and facing right. Its wheels stand on the bottom edge.
 * Draw the parts in this order.
 */
export const TRUCK_ICON = {
  viewBox: `0 0 ${WIDTH} ${GROUND}`,
  width: WIDTH,
  height: GROUND,
  /** Trailer, coupling and cab: filled white, with an ink line of lineWidth. */
  body: "M1 1.5H32V17.5H1Z M32 17.5H35 M35 18.5V4.5Q35 2 37.5 2H41C44 2 45.5 5.5 47.3 9.3L52.3 10.3Q54.8 10.8 54.8 13.3V18.5Z",
  lineWidth: 1.6,
  /** Filled with ink, without a line. */
  window: "M39.4 5H41C42.6 5 43.5 7 44.5 9.3H39.4Z",
  /** Filled with ink, with a white line of wheelGap that lifts them off the body. */
  wheels: AXLES.map(wheelAt).join(" "),
  wheelGap: 1.1,
  /** The middle of each wheel. */
  axles: AXLES,
  axleY: GROUND - WHEEL_RADIUS,
};
