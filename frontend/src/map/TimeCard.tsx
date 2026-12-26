import type { MapLibreMap } from "maplibre-gl";
import { type Ref, useMemo, useState } from "react";

import type { Trip } from "../api";
import { RISK_LEVELS } from "../risk";
import { describeWeatherBriefly, formatSliderTime } from "../wording";
import { checkpointAtMile, type Drive, truckMile } from "./drive";
import { Haze } from "./Haze";
import { RiskLegend } from "./RiskLegend";
import { risksInTrip } from "./risksInTrip";
import { LAST_HOUR, TimeSlider } from "./TimeSlider";
import { Truck } from "./Truck";

type TimeCardProps = {
  ref: Ref<HTMLDivElement>;
  map: MapLibreMap | null;
  trip: Trip;
  drive: Drive;
};

/** Holds the time itself, so that dragging renders nothing else on the page. */
export function TimeCard({ ref, map, trip, drive }: TimeCardProps) {
  const [hour, setHour] = useState(0);
  const risks = useMemo(() => risksInTrip(trip), [trip]);
  const departure = drive.checkpoints[0]!.eta;
  const checkpoint = checkpointAtMile(drive, truckMile(drive, hour));
  const hasArrived = hour >= drive.arrivalHour;
  const time = formatSliderTime(departure, hour);
  const riskName = `${RISK_LEVELS[checkpoint.risk].name} risk`;
  const weather = describeWeatherBriefly(checkpoint);
  const situation = hasArrived ? "You have arrived" : `${riskName}, ${weather}`;

  return (
    <div ref={ref} className="time-card">
      <p className="time-card-now">
        <strong>{time}</strong>
        <span>
          {hasArrived ? (
            situation
          ) : (
            <>
              <strong>{riskName}</strong>, {weather}
            </>
          )}
        </span>
      </p>
      <TimeSlider
        drive={drive}
        hour={hour}
        spokenValue={`${time}. ${situation}`}
        onChange={setHour}
      />
      {risks.length > 1 && <RiskLegend risks={risks} />}
      <p className="time-card-note">{describeMap(risks.length > 1, hasArrived, hour)}</p>
      {map && <Haze map={map} trip={trip} departure={departure} hour={hour} />}
      {map && <Truck map={map} drive={drive} hour={hour} />}
    </div>
  );
}

function describeMap(hasRisk: boolean, hasArrived: boolean, hour: number): string {
  if (!hasRisk) return "Low risk everywhere for the next 48 hours.";
  if (hasArrived) return "Haze: the weather at this time, after your trip.";
  if (hour === LAST_HOUR) return "The haze ends here. The road colors go on to the end.";
  return "Road: the weather when you get there. Haze: the weather at this time.";
}
