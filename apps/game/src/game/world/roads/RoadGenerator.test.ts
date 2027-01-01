import { afterEach, describe, expect, it } from "vitest";
import type { MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { generateRoadNetworkData } from "./RoadGenerator";

const geometryCollection: MapFeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "way/north",
      osmType: "way",
      geometry: {
        type: "LineString",
        coordinates: [
          [72.969, 20.767],
          [72.969, 20.768],
        ],
      },
      properties: {
        layer: "roads",
        tags: { highway: "residential", sidewalk: "both" },
      },
    },
    {
      type: "Feature",
      id: "way/east",
      osmType: "way",
      geometry: {
        type: "LineString",
        coordinates: [
          [72.969, 20.768],
          [72.97, 20.768],
        ],
      },
      properties: { layer: "roads", tags: { highway: "tertiary" } },
    },
  ],
};

const generatedGeometries: Array<{ dispose: () => void }> = [];

afterEach(() => {
  for (const geometry of generatedGeometries.splice(0)) geometry.dispose();
});

describe("road geometry generation", () => {
  it("creates material batches, sidewalk ribbons, and a connected intersection", () => {
    const network = generateRoadNetworkData(geometryCollection, {
      latitude: 20.767,
      longitude: 72.969,
    });
    generatedGeometries.push(
      ...network.roadBatches.map(({ geometry }) => geometry),
      ...(network.sidewalkGeometry ? [network.sidewalkGeometry] : []),
      ...(network.curbGeometry ? [network.curbGeometry] : []),
      ...(network.markingGeometry ? [network.markingGeometry] : []),
    );

    expect(network.roadBatches.map(({ roadClass }) => roadClass).sort()).toEqual([
      "residential",
      "tertiary",
    ]);
    expect(network.intersections).toHaveLength(1);
    expect(network.intersections[0]?.radius).toBeGreaterThan(0);
    expect(network.sidewalkGeometry?.getAttribute("position").count).toBeGreaterThan(0);
    expect(network.curbGeometry?.getAttribute("position").count).toBeGreaterThan(0);
    expect(network.markingGeometry?.getAttribute("position").count).toBeGreaterThan(0);
    expect(
      network.roadBatches.every(({ geometry }) =>
        Array.from(geometry.getAttribute("position").array).every(Number.isFinite),
      ),
    ).toBe(true);
  });

  it("keeps residential street markings absent unless OSM provides them", () => {
    const collection: MapFeatureCollection = {
      type: "FeatureCollection",
      features: [geometryCollection.features[0]!],
    };
    const network = generateRoadNetworkData(collection, {
      latitude: 20.767,
      longitude: 72.969,
    });

    generatedGeometries.push(
      ...network.roadBatches.map(({ geometry }) => geometry),
      ...(network.sidewalkGeometry ? [network.sidewalkGeometry] : []),
      ...(network.curbGeometry ? [network.curbGeometry] : []),
      ...(network.markingGeometry ? [network.markingGeometry] : []),
    );
    expect(network.sidewalkGeometry?.getAttribute("position").count).toBeGreaterThan(0);
    expect(network.markingGeometry).toBeNull();
    expect(network.intersections).toEqual([]);
  });

  it("infers footpaths and center dashes on mapped tertiary streets", () => {
    const collection: MapFeatureCollection = {
      type: "FeatureCollection",
      features: [geometryCollection.features[1]!],
    };
    const network = generateRoadNetworkData(collection, {
      latitude: 20.767,
      longitude: 72.969,
    });

    generatedGeometries.push(
      ...network.roadBatches.map(({ geometry }) => geometry),
      ...(network.sidewalkGeometry ? [network.sidewalkGeometry] : []),
      ...(network.curbGeometry ? [network.curbGeometry] : []),
      ...(network.markingGeometry ? [network.markingGeometry] : []),
    );
    expect(network.sidewalkGeometry?.getAttribute("position").count).toBeGreaterThan(0);
    expect(network.markingGeometry?.getAttribute("position").count).toBeGreaterThan(0);
  });
});
