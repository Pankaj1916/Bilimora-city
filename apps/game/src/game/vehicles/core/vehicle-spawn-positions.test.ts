import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defaultVehicleCatalog } from "@virtual-bilimora/game-config";
import type { MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { findVehicleSpawnPoints } from "./vehicle-spawn-positions";
import { defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import { findInitialSpawnPoint } from "../../world/map/MapLoader";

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
    expect(spawns.every(({ position }) => position.y > 0)).toBe(true);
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
  });
});
