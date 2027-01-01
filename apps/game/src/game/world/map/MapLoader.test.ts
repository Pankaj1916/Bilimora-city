import { describe, expect, it } from "vitest";
import type { MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { countMapFeatures, findInitialSpawnPoint } from "./MapLoader";

const origin = { latitude: 20.7671693, longitude: 72.9693451 };

describe("map loading helpers", () => {
  it("chooses a mapped drivable road instead of a closer footpath", () => {
    const collection: MapFeatureCollection = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          id: "way/footway",
          osmType: "way",
          geometry: {
            type: "LineString",
            coordinates: [
              [origin.longitude, origin.latitude],
              [origin.longitude + 0.0001, origin.latitude],
            ],
          },
          properties: { layer: "roads", tags: { highway: "footway" } },
        },
        {
          type: "Feature",
          id: "way/residential",
          osmType: "way",
          geometry: {
            type: "LineString",
            coordinates: [
              [origin.longitude + 0.0002, origin.latitude],
              [origin.longitude + 0.0003, origin.latitude],
            ],
          },
          properties: { layer: "roads", tags: { highway: "residential" } },
        },
      ],
    };

    const spawn = findInitialSpawnPoint(collection, origin, origin);

    expect(spawn.y).toBe(1.05);
    expect(spawn.x).toBeGreaterThan(15);
    expect(spawn.z).toBeCloseTo(0, 5);
  });

  it("fails explicitly when the dataset has no drivable streets", () => {
    expect(() =>
      findInitialSpawnPoint({ type: "FeatureCollection", features: [] }, origin, origin),
    ).toThrow(/No mapped drivable road/);
  });

  it("counts geographic layers from the parsed dataset", () => {
    expect(
      countMapFeatures({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            id: "way/road",
            osmType: "way",
            geometry: {
              type: "LineString",
              coordinates: [
                [72.969, 20.767],
                [72.97, 20.768],
              ],
            },
            properties: { layer: "roads", tags: { highway: "primary" } },
          },
          {
            type: "Feature",
            id: "way/building",
            osmType: "way",
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [72.969, 20.767],
                  [72.97, 20.767],
                  [72.97, 20.768],
                  [72.969, 20.768],
                  [72.969, 20.767],
                ],
              ],
            },
            properties: { layer: "buildings", tags: { building: "yes" } },
          },
        ],
      }),
    ).toMatchObject({ roads: 1, buildings: 1, railways: 0 });
  });
});
