import { type MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { TRUCK_ICON } from "../truckIcon";
import { type Drive, truckPosition } from "./drive";
import { useGlide } from "./useGlide";

/** Puts the wheels just above the widest road. */
const ABOVE_ROAD_PX = 5;

type TruckProps = { map: MapLibreMap; drive: Drive; hour: number };

export function Truck({ map, drive, hour }: TruckProps) {
  const [element] = useState(() => document.createElement("div"));
  const [marker] = useState(
    () =>
      new Marker({
        element,
        anchor: "bottom",
        offset: [0, -ABOVE_ROAD_PX],
        subpixelPositioning: true,
      }),
  );
  const shownHour = useGlide(hour);

  useEffect(() => {
    marker.setLngLat(truckPosition(drive, shownHour));
  }, [marker, drive, shownHour]);

  useEffect(() => {
    marker.addTo(map);
    return () => {
      marker.remove();
    };
  }, [map, marker]);

  return createPortal(
    <svg
      className={headsWest(drive) ? "map-truck heads-west" : "map-truck"}
      viewBox={TRUCK_ICON.viewBox}
      aria-hidden="true"
    >
      <path className="truck-body" d={TRUCK_ICON.body} strokeWidth={TRUCK_ICON.lineWidth} />
      <path d={TRUCK_ICON.window} />
      <path className="truck-wheels" d={TRUCK_ICON.wheels} strokeWidth={TRUCK_ICON.wheelGap} />
    </svg>,
    element,
  );
}

const headsWest = ({ road: { points } }: Drive) => points.at(-1)![0] < points[0]![0];
