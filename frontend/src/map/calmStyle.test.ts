import type { LayerSpecification } from "maplibre-gl";
import { expect, test } from "vitest";

import { calmStyle } from "./calmStyle";

const layer = (id: string, type: string) => ({ id, type, source: "s" }) as LayerSpecification;

test("keeps only the calm layers, with state lines under the country's", () => {
  const { layers } = calmStyle({
    version: 8,
    sources: {},
    layers: [
      { id: "background", type: "background" },
      layer("water", "fill"),
      layer("highway-shield-us-interstate", "symbol"),
      layer("boundary_2", "line"),
      layer("label_city", "symbol"),
    ],
  });
  expect(layers.map(({ id }) => id)).toEqual(["water", "state-lines", "boundary_2", "label_city"]);
});
