import type { FilterSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";

const WATER = "#e6ebec";
const STATE_LINE = "#dedbd5";
const COUNTRY_LINE = "#cfccc5";
const ROAD = "#e9e6e0";
const LABEL = "#716d66";
/** The least important rank of city to name, by zoom. A lower rank is a larger city. */
const CITY_RANKS = ["step", ["zoom"], 4, 5, 6, 6, 8, 7, 12, 8, 99];

/** The names that the trip shows itself, kept in the map's global state. */
export const NAMED_BY_TRIP = "namedByTrip";

type Changes = {
  minzoom?: number;
  filter?: FilterSpecification;
  layout?: object;
  paint?: object;
};

const CITY: Changes = {
  filter: [
    "all",
    ["<=", ["get", "rank"], CITY_RANKS],
    ["!", ["in", ["get", "name_en"], ["global-state", NAMED_BY_TRIP]]],
  ] as unknown as FilterSpecification,
  layout: { "text-font": ["Noto Sans Regular"], "icon-size": 0.25 },
  paint: {
    "text-color": LABEL,
    // Readable where the road runs through the name.
    "text-halo-color": "#ffffff",
    "text-halo-width": 2,
    "icon-opacity": 0.5,
  },
};

/** The only layers of the base map that stay, and what changes about them. */
const KEPT_LAYERS: Record<string, Changes> = {
  water: { paint: { "fill-color": WATER } },
  highway_major_inner: { minzoom: 8, paint: { "line-color": ROAD } },
  highway_motorway_inner: { minzoom: 6, paint: { "line-color": ROAD } },
  boundary_2: { paint: { "line-color": COUNTRY_LINE } },
  label_state: { minzoom: 4, paint: { "text-color": LABEL } },
  label_city: CITY,
  label_city_capital: CITY,
};

const STATE_LINES: LayerSpecification = {
  id: "state-lines",
  type: "line",
  source: "openmaptiles",
  "source-layer": "boundary",
  filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]],
  paint: { "line-color": STATE_LINE, "line-width": 1 },
};

/**
 * Leaves only what helps to recognise the trip. Without its background layer the map is clear, so
 * the land has the colour of the page behind it, from before the map has loaded.
 */
export function calmStyle(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.flatMap((layer) => {
    const changes = KEPT_LAYERS[layer.id];
    const kept = changes ? [merge(layer, changes)] : [];
    return layer.id === "boundary_2" ? [STATE_LINES, ...kept] : kept;
  });
  return { ...style, layers, state: { [NAMED_BY_TRIP]: { default: [] } } };
}

function merge(layer: LayerSpecification, { filter, layout, paint, minzoom }: Changes) {
  const ownFilter = "filter" in layer ? layer.filter : undefined;
  return {
    ...layer,
    minzoom: minzoom ?? layer.minzoom ?? 0,
    ...(ownFilter && { filter: filter ? ["all", ownFilter, filter] : ownFilter }),
    layout: { ...layer.layout, ...layout },
    paint: { ...layer.paint, ...paint },
  } as LayerSpecification;
}
