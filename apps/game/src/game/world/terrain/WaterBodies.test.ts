import { afterEach, describe, expect, it } from "vitest";
import type { MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { createWaterGeometry } from "./WaterBodies";

const waterFeatures: MapFeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "way/water-polygon",
      osmType: "way",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [72.9692, 20.7671],
            [72.9695, 20.7671],
            [72.9695, 20.7674],
            [72.9692, 20.7674],
            [72.9692, 20.7671],
          ],
        ],
      },
      properties: { layer: "waterBodies", tags: { natural: "water" } },
    },
    {
      type: "Feature",
      id: "way/waterway",
      osmType: "way",
      geometry: {
        type: "LineString",
        coordinates: [
          [72.9691, 20.7672],
          [72.9696, 20.7673],
        ],
      },
      properties: { layer: "waterBodies", tags: { waterway: "stream" } },
    },
  ],
};

describe("createWaterGeometry", () => {
  let geometry: ReturnType<typeof createWaterGeometry> = null;
  afterEach(() => geometry?.dispose());

  it("merges mapped water polygons and waterways with compatible attributes", () => {
    geometry = createWaterGeometry(waterFeatures, {
      latitude: 20.7671693,
      longitude: 72.9693451,
    });

    expect(geometry).not.toBeNull();
    expect(geometry?.getAttribute("position").count).toBeGreaterThan(0);
    expect(geometry?.getAttribute("uv")).toBeUndefined();
  });
});
