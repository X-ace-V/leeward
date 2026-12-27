import { type MapLibreMap, Popup } from "maplibre-gl";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { Checkpoint } from "../api";
import { RISK_LEVELS } from "../risk";
import { describeWeather, formatClockTime, formatWholeNumber } from "../wording";

/** On a small map it is half as wide, so that it fits on one side of any place, above the buttons. */
const SMALL_MAP = { maxWidth: "11rem", offset: 4, padding: { bottom: 56 } };
const WIDE_MAP = { maxWidth: "18rem", offset: 10 };

type CheckpointPopupProps = {
  map: MapLibreMap;
  checkpoint: Checkpoint;
};

/** Follows the pointer along the road. The table of checkpoints says the same in text. */
export function CheckpointPopup({ map, checkpoint }: CheckpointPopupProps) {
  const [content] = useState(() => document.createElement("div"));

  useEffect(() => {
    // The pointer decides when it opens and closes.
    const popup = new Popup({
      closeOnClick: false,
      closeButton: false,
      ...(matchMedia("(max-width: 799px)").matches ? SMALL_MAP : WIDE_MAP),
    })
      .setLngLat([checkpoint.lon, checkpoint.lat])
      .setDOMContent(content)
      .addTo(map);
    return () => {
      popup.remove();
    };
  }, [map, checkpoint, content]);

  return createPortal(
    <>
      <strong>{RISK_LEVELS[checkpoint.risk].name} risk when you get there</strong>
      <p>
        Mile {formatWholeNumber(checkpoint.mile)}, {formatClockTime(checkpoint.eta)}
      </p>
      <p>{describeWeather(checkpoint)}</p>
    </>,
    content,
  );
}
