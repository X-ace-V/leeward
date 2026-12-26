import type { MapLibreMap } from "maplibre-gl";

import type { Box } from "./boxes";
import { CITIES } from "./labelLayers";

/** The layers of the base map that name something, as calmStyle keeps them. */
const NAME_LAYERS = ["label_city", "label_city_capital", "label_state", CITIES];
const LETTER_PX = 4;
const HALF_HEIGHT_PX = 12;
/** Room for a name on any side of its place. */
const AROUND_CITY_PX = 30;

/** Roughly what the names on the map cover, as it does not tell exactly. */
export function mapNameBoxes(map: MapLibreMap): Box[] {
  return map.queryRenderedFeatures({ layers: NAME_LAYERS }).flatMap(({ geometry, properties, layer }) => {
    if (geometry.type !== "Point") return [];
    const { x, y } = map.project(geometry.coordinates as [number, number]);
    const name = String(properties.name_en ?? properties.name);
    const halfWidth = name.length * LETTER_PX + 6;
    const halfHeight = layer.id === CITIES ? AROUND_CITY_PX : HALF_HEIGHT_PX;
    return [{ left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight }];
  });
}
