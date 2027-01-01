import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defaultVehicleCatalog } from "@virtual-bilimora/game-config";
import type { MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { findVehicleSpawnPoints } from "./vehicle-spawn-positions";
import { defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import { findInitialSpawnPoint } from "../../world/map/MapLoader";
import { latLonToWorld } from "@virtual-bilimora/shared-types";
import { getGroundedVehicleCenterY } from "./VehicleTypes";

const features: MapFeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "way/road",
      osmType: "way",
      geometry: {
        type: "LineString",
        coordinates: [
          [0, 0],
          [0.001, 0],
        ],
      },
      properties: { layer: "roads", tags: { highway: "residential" } },
    },
    {
      type: "Feature",
      id: "way/footpath",
      osmType: "way",
      geometry: {
        type: "LineString",
        coordinates: [
          [0, 0.0001],
          [0.001, 0.0001],
        ],
      },
      properties: { layer: "roads", tags: { highway: "footway" } },
    },
  ],
};

describe("findVehicleSpawnPoints", () => {
  it("places the small configured catalog near a drivable road within bounds", () => {
    const spawns = findVehicleSpawnPoints(
      features,
      { longitude: 0, latitude: 0 },
      { x: 55.6, y: 1, z: 0 },
      defaultVehicleCatalog,
      { minX: -100, maxX: 200, minZ: -100, maxZ: 100 },
    );
    expect(spawns).toHaveLength(defaultVehicleCatalog.length);
    expect(new Set(spawns.map(({ vehicleId }) => vehicleId)).size).toBe(spawns.length);
    expect(spawns.every(({ position }) => position.x >= -100 && position.x <= 200)).toBe(true);
    expect(
      spawns.every(({ vehicleId, position }) => {
        const vehicle = defaultVehicleCatalog.find(({ id }) => id === vehicleId);
        return vehicle && position.y === getGroundedVehicleCenterY(vehicle);
      }),
    ).toBe(true);
  });

  it("does not spawn a vehicle when no nearby drivable route exists", () => {
    const pedestrianOnly = {
      ...features,
      features: [features.features[1]!],
    };
    expect(
      findVehicleSpawnPoints(
        pedestrianOnly,
        { longitude: 0, latitude: 0 },
        { x: 55.6, y: 1, z: 0 },
        defaultVehicleCatalog,
        { minX: -100, maxX: 200, minZ: -100, maxZ: 100 },
      ),
    ).toEqual([]);
  });

  it("does not place a vehicle inside an OSM building footprint", () => {
    const blockedFeatures: MapFeatureCollection = {
      ...features,
      features: [
        features.features[0]!,
        {
          type: "Feature",
          id: "way/building",
          osmType: "way",
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [0.00049, 0.000012],
                [0.00051, 0.000012],
                [0.00051, 0.000014],
                [0.00049, 0.000014],
                [0.00049, 0.000012],
              ],
            ],
          },
          properties: { layer: "buildings", tags: { building: "yes" } },
        },
      ],
    };
    const car = defaultVehicleCatalog.find(({ category }) => category === "car")!;

    expect(
      findVehicleSpawnPoints(
        blockedFeatures,
        { longitude: 0, latitude: 0 },
        { x: 55.6, y: 1, z: 0 },
        [car],
        { minX: -100, maxX: 200, minZ: -100, maxZ: 100 },
      ),
    ).toEqual([]);
  });

  it("finds vehicle positions on the checked-in Bilimora road extract", () => {
    const map = JSON.parse(
      readFileSync(resolve(process.cwd(), "public", "maps", "bilimora-central.geojson"), "utf8"),
    ) as MapFeatureCollection;
    const playerSpawn = findInitialSpawnPoint(
      map,
      defaultBilimoraMapConfig.spawnAnchor,
      defaultBilimoraMapConfig.origin,
    );
    const spawns = findVehicleSpawnPoints(
      map,
      defaultBilimoraMapConfig.origin,
      playerSpawn,
      defaultVehicleCatalog,
      defaultBilimoraMapConfig.worldBounds,
    );
    expect(spawns).toHaveLength(defaultVehicleCatalog.length);
    const nearestBuilding = map.features
      .filter(
        (feature) =>
          feature.properties.layer === "buildings" && feature.geometry.type === "Polygon",
      )
      .map((feature) => {
        if (feature.geometry.type !== "Polygon") return Number.POSITIVE_INFINITY;
        const ring = feature.geometry.coordinates[0]?.slice(0, -1) ?? [];
        if (ring.length === 0) return Number.POSITIVE_INFINITY;
        const center = ring.reduce(
          (sum, [longitude, latitude]) => ({
            x:
              sum.x +
              latLonToWorld(
                { longitude, latitude },
                defaultBilimoraMapConfig.origin,
              ).x /
                ring.length,
            z:
              sum.z +
              latLonToWorld(
                { longitude, latitude },
                defaultBilimoraMapConfig.origin,
              ).z /
                ring.length,
          }),
          { x: 0, z: 0 },
        );
        return Math.hypot(center.x - playerSpawn.x, center.z - playerSpawn.z);
      })
      .sort((first, second) => first - second);
    expect(nearestBuilding[0]).toBeLessThan(30);
    expect(spawns.every(({ position }) => Math.abs(position.y) < 2)).toBe(true);
  });
});
