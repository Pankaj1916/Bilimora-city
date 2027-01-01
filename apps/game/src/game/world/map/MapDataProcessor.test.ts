import { describe, expect, it } from "vitest";
import { clipLineToBounds, clipPolygonToBounds, convertOsmToMapFeatures } from "./MapDataProcessor";

const bounds = { west: 0, south: 0, east: 1, north: 1 };

describe("OSM map data processing", () => {
  it("clips roads to the playable bounds without breaking connected points", () => {
    expect(
      clipLineToBounds(
        [
          [-1, 0.5],
          [0.5, 0.5],
          [2, 0.5],
        ],
        bounds,
      ),
    ).toEqual([
      [
        [0, 0.5],
        [0.5, 0.5],
        [1, 0.5],
      ],
    ]);
  });

  it("clips polygon footprints and returns a closed ring", () => {
    const [ring] = clipPolygonToBounds(
      [
        [-1, -1],
        [2, -1],
        [2, 2],
        [-1, 2],
        [-1, -1],
      ],
      bounds,
    );

    expect(ring).toBeDefined();
    expect(ring?.[0]).toEqual(ring?.at(-1));
    expect(
      ring?.every(
        ([longitude, latitude]) =>
          longitude >= 0 && longitude <= 1 && latitude >= 0 && latitude <= 1,
      ),
    ).toBe(true);
  });

  it("converts mapped roads and building footprints while excluding out-of-bounds landmarks", () => {
    const collection = convertOsmToMapFeatures(
      [
        { id: "1", latitude: 0.2, longitude: 0.2, tags: {} },
        { id: "2", latitude: 0.3, longitude: 0.3, tags: {} },
        { id: "3", latitude: 0.4, longitude: 0.4, tags: {} },
        { id: "4", latitude: 0.4, longitude: 0.2, tags: {} },
        { id: "5", latitude: 0.7, longitude: 0.1, tags: {} },
        { id: "6", latitude: 0.7, longitude: 1.2, tags: { place: "town", name: "Outside" } },
        {
          id: "7",
          latitude: 0.6,
          longitude: 0.6,
          tags: { shop: "convenience", name: "Mapped Shop" },
        },
      ],
      [
        { id: "100", nodeIds: ["1", "2"], tags: { highway: "residential", name: "Mapped Road" } },
        { id: "200", nodeIds: ["1", "2", "3", "4", "1"], tags: { building: "school" } },
        { id: "300", nodeIds: ["5", "6"], tags: { highway: "tertiary" } },
      ],
      bounds,
    );

    expect(collection.features.map((feature) => feature.properties.layer)).toEqual([
      "landmarks",
      "roads",
      "buildings",
      "roads",
    ]);
    expect(collection.features[0]?.properties.tags.name).toBe("Mapped Shop");
    expect(collection.features[1]?.properties.tags.name).toBe("Mapped Road");
    expect(collection.features[2]?.geometry.type).toBe("Polygon");
    expect(collection.features[3]?.geometry.type).toBe("LineString");
    expect(collection.features.some((feature) => feature.id === "node/6")).toBe(false);
  });

  it("keeps mapped cycleways and cultivated land as real map features", () => {
    const collection = convertOsmToMapFeatures(
      [
        { id: "1", latitude: 0.2, longitude: 0.2, tags: {} },
        { id: "2", latitude: 0.3, longitude: 0.3, tags: {} },
        { id: "3", latitude: 0.4, longitude: 0.4, tags: {} },
        { id: "4", latitude: 0.4, longitude: 0.2, tags: {} },
      ],
      [
        { id: "cycle", nodeIds: ["1", "2"], tags: { highway: "cycleway" } },
        {
          id: "field",
          nodeIds: ["1", "2", "3", "4", "1"],
          tags: { landuse: "farmland" },
        },
      ],
      bounds,
    );

    expect(collection.features.map((feature) => feature.properties.layer)).toEqual([
      "roads",
      "greenAreas",
    ]);
    expect(collection.features[0]?.properties.tags.highway).toBe("cycleway");
    expect(collection.features[1]?.properties.tags.landuse).toBe("farmland");
  });
});
