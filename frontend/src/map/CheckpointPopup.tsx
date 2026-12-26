import { type MapLibreMap, Popup } from "maplibre-gl";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { Checkpoint } from "../api";
import { RISK_LEVELS } from "../risk";
import { describeWeather, formatTime, formatWholeNumber } from "../wording";

type CheckpointPopupProps = {
  map: MapLibreMap;
  checkpoint: Checkpoint;
  onClose: () => void;
};

export function CheckpointPopup({ map, checkpoint, onClose }: CheckpointPopupProps) {
  const [content] = useState(() => document.createElement("div"));

  useEffect(() => {
    // The map's own click handler decides what a click closes.
    const popup = new Popup({ closeOnClick: false, offset: 10 })
      .setLngLat([checkpoint.lon, checkpoint.lat])
      .setDOMContent(content)
      .addTo(map);
    popup.on("close", onClose);
    return () => {
      popup.off("close", onClose);
      popup.remove();
    };
  }, [map, checkpoint, content, onClose]);

  return createPortal(
    <>
      <strong>{RISK_LEVELS[checkpoint.risk].name} risk</strong>
      <p>
        Mile {formatWholeNumber(checkpoint.mile)}, {formatTime(checkpoint.eta)}
      </p>
      <p>{describeWeather(checkpoint)}</p>
    </>,
    content,
  );
}
