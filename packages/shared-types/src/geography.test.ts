import { describe, expect, it } from "vitest";
import { calculateDistance, calculateWorldBounds, latLonToWorld, worldToLatLon } from "./index.js";

const origin = { latitude: 20.7671693, longitude: 72.9693451 };

describe("local geographic coordinates", () => {
  it("converts Bilimora latitude/longitude into east/north meter coordinates", () => {
    expect(
      latLonToWorld({ latitude: origin.latitude + 0.001, longitude: origin.longitude }, origin),
    ).toEqual({
      x: 0,
      z: expect.closeTo(-111.195, 0),
    });
    expect(
      latLonToWorld({ latitude: origin.latitude, longitude: origin.longitude + 0.001 }, origin).x,
    ).toBeCloseTo(104.1, 0);
  });

  it("converts local meter coordinates back to geographic coordinates", () => {
    const point = { latitude: 20.7693, longitude: 72.9741 };
    const projected = latLonToWorld(point, origin);

    expect(worldToLatLon(projected, origin).latitude).toBeCloseTo(point.latitude, 10);
    expect(worldToLatLon(projected, origin).longitude).toBeCloseTo(point.longitude, 10);
  });

  it("calculates haversine distance and projected world bounds", () => {
    const northPoint = { latitude: origin.latitude + 0.001, longitude: origin.longitude };
    expect(calculateDistance(origin, northPoint)).toBeCloseTo(111.195, 1);

    const bounds = calculateWorldBounds(
      {
        west: origin.longitude - 0.001,
        east: origin.longitude + 0.001,
        south: origin.latitude - 0.001,
        north: origin.latitude + 0.001,
      },
      origin,
    );

    expect(bounds.minX).toBeLessThan(-100);
    expect(bounds.maxX).toBeGreaterThan(100);
    expect(bounds.minZ).toBeLessThan(-111);
    expect(bounds.maxZ).toBeGreaterThan(111);
  });
});
