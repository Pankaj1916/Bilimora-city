import { describe, expect, it } from "vitest";
import type { MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";
import { createUrbanEnvironmentPlacements } from "./UrbanPlacements";

const origin = { latitude: 20.767, longitude: 72.969 };
const collection: MapFeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "way/long-tertiary",
      osmType: "way",
      geometry: {
        type: "LineString",
        coordinates: [
          [72.968, 20.767],
          [72.9701, 20.767],
        ],
      },
      properties: { layer: "roads", tags: { highway: "tertiary" } },
    },
    {
      type: "Feature",
      id: "way/frontage",
      osmType: "way",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [72.9687, 20.76704],
            [72.9689, 20.76704],
            [72.9689, 20.76714],
            [72.9687, 20.76714],
            [72.9687, 20.76704],
          ],
        ],
      },
      properties: { layer: "buildings", tags: { building: "yes" } },
    },
  ],
};

function pointInsideFootprint(x: number, z: number): boolean {
  const feature = collection.features[1]!;
  if (feature.geometry.type !== "Polygon") return false;
  const ring = feature.geometry.coordinates[0]!.slice(0, -1).map(([longitude, latitude]) => {
    const position = latLonToWorld({ latitude, longitude }, origin);
    return { x: position.x, z: position.z };
  });
  let inside = false;
  for (
    let index = 0, previous = ring.length - 1;
    index < ring.length;
    previous = index, index += 1
  ) {
    const currentPoint = ring[index]!;
    const previousPoint = ring[previous]!;
    if (
      currentPoint.z > z !== previousPoint.z > z &&
      x <
        ((previousPoint.x - currentPoint.x) * (z - currentPoint.z)) /
          (previousPoint.z - currentPoint.z || 1e-9) +
          currentPoint.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

describe("urban roadside placement", () => {
  it("is deterministic, keeps props within configured bounds, and respects building footprints", () => {
    const placements = createUrbanEnvironmentPlacements(collection, origin, { x: 0, z: 0 });
    expect(createUrbanEnvironmentPlacements(collection, origin, { x: 0, z: 0 })).toEqual(
      placements,
    );
    expect(placements.streetLights.length).toBeGreaterThan(0);
    expect(placements.utilityPoles.length).toBeGreaterThan(0);

    for (const placement of [
      ...placements.trees,
      ...placements.streetLights,
      ...placements.utilityPoles,
    ]) {
      expect(Number.isFinite(placement.x)).toBe(true);
      expect(Number.isFinite(placement.z)).toBe(true);
      expect(placement.x).not.toBeCloseTo(0, 0);
      expect(placement.z).not.toBeCloseTo(0, 0);
      expect(pointInsideFootprint(placement.x, placement.z)).toBe(false);
    }

    expect(placements.trees.length).toBeLessThanOrEqual(140);
    expect(placements.streetLights.length).toBeLessThanOrEqual(160);
    expect(placements.utilityPoles.length).toBeLessThanOrEqual(180);
  });
});
