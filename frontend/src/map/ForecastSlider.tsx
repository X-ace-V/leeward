import type { MapLibreMap } from "maplibre-gl";
import { useEffect, useMemo, useState } from "react";

import type { Trip } from "../api";
import { describeForecastHour, formatForecastTime } from "../wording";
import { buildTripHeatGrid, showHeat } from "./heatLayer";

const LAST_HOUR = 48;

/** Holds the hour itself, so that dragging renders nothing else on the page. */
export function ForecastSlider({ map, trip }: { map: MapLibreMap; trip: Trip }) {
  const [hour, setHour] = useState(0);
  const grid = useMemo(() => buildTripHeatGrid(trip), [trip]);
  const description = describeForecastHour(hour);
  const time = formatForecastTime(trip.heatmap.start, hour);

  useEffect(() => showHeat(map, grid, trip, hour), [map, grid, trip, hour]);

  return (
    <div className="forecast-slider">
      <p>
        <strong>{description}</strong>
        <span>{time}</span>
      </p>
      <input
        type="range"
        min={0}
        max={LAST_HOUR}
        value={hour}
        onChange={(event) => setHour(event.target.valueAsNumber)}
        aria-label="Forecast time"
        aria-valuetext={`${description}, ${time}`}
        aria-describedby="forecast-explanation"
      />
      <p id="forecast-explanation">
        Shading shows the weather along every route at this time; dots show it when your truck gets
        there.
      </p>
    </div>
  );
}
