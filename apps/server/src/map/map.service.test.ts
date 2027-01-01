import { describe, expect, it } from "vitest";
import { MapService } from "./map.service.js";

describe("MapService", () => {
  const service = new MapService();

  it("returns validated static map configuration and bounds", () => {
    const config = service.getConfig();
    const bounds = service.getBounds();

    expect(config.coordinateSystem).toBe("local-tangent-plane-east-north-meters");
    expect(config.assetUrl).toBe("/maps/bilimora-central.geojson");
    expect(bounds.geographicBounds).toEqual(config.geographicBounds);
    expect(bounds.worldBounds.minX).toBeLessThan(bounds.worldBounds.maxX);
    expect(bounds.worldBounds.minZ).toBeLessThan(bounds.worldBounds.maxZ);
  });

  it("returns OSM attribution, license, and generated layer counts", () => {
    const metadata = service.getMetadata();

    expect(metadata.source).toBe("OpenStreetMap");
    expect(metadata.attribution).toContain("OpenStreetMap contributors");
    expect(metadata.license).toBe("ODbL-1.0");
    expect(metadata.featureCounts.roads).toBeGreaterThan(0);
    expect(metadata.featureCounts.roads).toBe(724);
    expect(metadata.featureCounts.buildings).toBe(45);
    expect(metadata.featureCounts.railways).toBeGreaterThan(0);
    expect(metadata.buildingAttributes).toMatchObject({
      footprints: 45,
      osmHeights: 0,
      estimatedHeights: 45,
    });
  });
});
