import { describe, expect, it } from "vitest";
import type { MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { generateBuildingVolumes } from "./BuildingGenerator";

const collection: MapFeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "way/1",
      osmType: "way",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [72.969, 20.767],
            [72.9692, 20.767],
            [72.9692, 20.7672],
            [72.969, 20.7672],
            [72.969, 20.767],
          ],
        ],
      },
      properties: {
        layer: "buildings",
        tags: { building: "school", name: "Mapped School", "building:levels": "3" },
      },
    },
    {
      type: "Feature",
      id: "way/2",
      osmType: "way",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [72.9693, 20.767],
            [72.9695, 20.767],
            [72.9695, 20.7672],
            [72.9693, 20.7672],
            [72.9693, 20.767],
          ],
        ],
      },
      properties: {
        layer: "buildings",
        tags: { building: "house", height: "8 m", "building:levels": "2" },
      },
    },
    {
      type: "Feature",
      id: "way/open",
      osmType: "way",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [72.9696, 20.767],
            [72.9698, 20.767],
            [72.9698, 20.7672],
            [72.9696, 20.7672],
          ],
        ],
      },
      properties: { layer: "buildings", tags: { building: "yes" } },
    },
    {
      type: "Feature",
      id: "way/shop",
      osmType: "way",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [72.9699, 20.767],
            [72.9701, 20.767],
            [72.9701, 20.7672],
            [72.9699, 20.7672],
            [72.9699, 20.767],
          ],
        ],
      },
      properties: {
        layer: "buildings",
        tags: { building: "yes", shop: "convenience", name: "Verified Grocer" },
      },
    },
  ],
};

describe("building footprint processing", () => {
  it("preserves mapped footprints and marks OSM heights versus visual estimates", () => {
    const volumes = generateBuildingVolumes(collection);

    expect(volumes).toHaveLength(3);
    expect(volumes[0]).toMatchObject({
      featureId: "way/1",
      name: "Mapped School",
      category: "school",
      heightMeters: 9,
      heightSource: "estimated-from-levels",
      floors: 3,
      floorSource: "osm",
    });
    expect(volumes[0]?.footprint).toEqual(collection.features[0]?.geometry.coordinates);
    expect(volumes[1]).toMatchObject({
      visualType: "residential",
      visualTypeSource: "osm",
      storefrontLabel: null,
      heightMeters: 8,
      heightSource: "osm",
      floors: 2,
      floorSource: "osm",
    });
    expect(volumes[2]).toMatchObject({
      visualType: "commercial",
      visualTypeSource: "osm",
      storefrontLabel: "Verified Grocer",
      storefrontLabelSource: "osm-name",
    });
    expect(generateBuildingVolumes(collection)).toEqual(volumes);
  });

  it("does not invent storefronts for unnamed buildings", () => {
    const unnamedBuilding = generateBuildingVolumes(collection).find(
      ({ featureId }) => featureId === "way/2",
    );

    expect(unnamedBuilding).toMatchObject({
      visualType: "residential",
      storefrontLabel: null,
      storefrontLabelSource: null,
    });
  });
});
