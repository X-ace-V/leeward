import { type MapLibreMap, Marker } from "maplibre-gl";

import type { LonLat } from "./geometry";

/** A thin ring that opens once around a town. It runs by itself, so that nothing else has to be drawn. */
export function createArrivalRings(map: MapLibreMap) {
  const rings = new Set<Marker>();

  return {
    open(place: LonLat) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const element = document.createElement("div");
      element.className = "arrival-ring";
      element.append(document.createElement("div"));
      const ring = new Marker({ element, subpixelPositioning: true }).setLngLat(place).addTo(map);
      // The marker calls itself a button for screen readers, which hear of the arrival elsewhere.
      element.ariaHidden = "true";
      rings.add(ring);
      element.addEventListener("animationend", () => {
        ring.remove();
        rings.delete(ring);
      });
    },
    remove() {
      for (const ring of rings) ring.remove();
      rings.clear();
    },
  };
}
