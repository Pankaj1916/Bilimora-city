import { describe, expect, it } from "vitest";
import {
  missionDefinitionSchema,
  mapFeatureCollectionSchema,
  worldInteractionCatalogSchema,
  worldInteractionMetadataSchema,
  playerVehicleStateSchema,
  vehicleCatalogSchema,
  vehicleConfigSchema,
  worldConfigSchema,
  worldMapConfigSchema,
  worldSpawnPointSchema,
} from "./index.js";

const validWorld = {
  worldId: "bilimora",
  worldName: "Virtual Bilimora",
  version: "0.1.0",
  coordinateSystem: "right-handed-y-up",
  initialSpawnPosition: { x: 0, y: 0, z: 0 },
  environmentConfiguration: {
    timeOfDay: "morning",
    ambientLightIntensity: 0.6,
    sunlightIntensity: 1.2,
    fogNear: 100,
    fogFar: 1500,
    groundColor: "#78916b",
    skyColor: "#b9d9ee",
  },
};

describe("world validation", () => {
  it("accepts a complete world configuration", () => {
    expect(worldConfigSchema.safeParse(validWorld).success).toBe(true);
  });

  describe("mission validation", () => {
    const mission = {
      id: "visit-station",
      slug: "visit-station",
      title: "Visit the Station",
      description: "Walk to a configured landmark.",
      category: "exploration",
      difficulty: "easy",
      estimatedMinutes: 5,
      startLocation: { x: 0, y: 1, z: 0 },
      objectives: [
        {
          id: "reach-station",
          description: "Visit the configured station",
          requiredProgress: 1,
          type: "reach-location",
          targetId: "bilimora-junction",
          location: { x: 5, y: 1.2, z: -4 },
          radius: 10,
        },
      ],
      rewards: { experience: 50, unlockMissionIds: [], achievementFlags: [] },
      prerequisites: [],
      minimumPlayerLevel: 1,
      repeatable: false,
      abandonable: true,
    };

    it("accepts a configured mission and its typed location objective", () => {
      expect(missionDefinitionSchema.safeParse(mission).success).toBe(true);
    });

    it("rejects unsafe objective locations, duplicate objective ids, and unbounded rewards", () => {
      expect(
        missionDefinitionSchema.safeParse({
          ...mission,
          objectives: [
            {
              ...mission.objectives[0],
              location: { x: Number.POSITIVE_INFINITY, y: 1, z: 0 },
            },
          ],
        }).success,
      ).toBe(false);
      expect(
        missionDefinitionSchema.safeParse({
          ...mission,
          objectives: [
            mission.objectives[0],
            { ...mission.objectives[0], id: mission.objectives[0].id },
          ],
        }).success,
      ).toBe(false);
      expect(
        missionDefinitionSchema.safeParse({
          ...mission,
          rewards: { ...mission.rewards, experience: 100_001 },
        }).success,
      ).toBe(false);
    });
  });

  it("rejects a world with an invalid position", () => {
    expect(
      worldConfigSchema.safeParse({
        ...validWorld,
        initialSpawnPosition: { x: Number.NaN, y: 0, z: 0 },
      }).success,
    ).toBe(false);
  });

  it("rejects spawn positions containing non-finite coordinates", () => {
    expect(
      worldSpawnPointSchema.safeParse({
        id: "spawn",
        worldId: "bilimora",
        name: "Entry",
        position: { x: 0, y: 0, z: Number.POSITIVE_INFINITY },
      }).success,
    ).toBe(false);
  });
});

describe("map validation", () => {
  const mapConfig = {
    worldId: "bilimora",
    worldName: "Virtual Bilimora",
    regionName: "Bilimora Junction",
    origin: { latitude: 20.7671693, longitude: 72.9693451 },
    coordinateSystem: "local-tangent-plane-east-north-meters",
    geographicBounds: { west: 72.963, south: 20.763, east: 72.975, north: 20.771 },
    worldBounds: { minX: -661, maxX: 589, minZ: -426, maxZ: 464 },
    spawnAnchor: { latitude: 20.7671693, longitude: 72.9693451 },
    datasetVersion: "2026-12-25",
    assetUrl: "/maps/bilimora-central.geojson",
    supportedLayers: ["roads", "buildings", "railways"],
  };

  const roadCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        id: "way/123",
        osmType: "way",
        geometry: {
          type: "LineString",
          coordinates: [
            [72.968, 20.767],
            [72.969, 20.768],
          ],
        },
        properties: {
          layer: "roads",
          tags: { highway: "residential" },
          nodeIds: ["1", "2"],
        },
      },
    ],
  };

  it("accepts valid map configuration and OSM road geometry", () => {
    expect(worldMapConfigSchema.safeParse(mapConfig).success).toBe(true);
    expect(mapFeatureCollectionSchema.safeParse(roadCollection).success).toBe(true);
  });

  describe("interaction validation", () => {
    it("accepts the configured metadata catalog", async () => {
      const { defaultInteractionCatalog } = await import("@virtual-bilimora/game-config");
      expect(worldInteractionCatalogSchema.safeParse(defaultInteractionCatalog).success).toBe(true);
    });

    describe("vehicle validation", () => {
      it("accepts the configured vehicle catalog and valid saved state", async () => {
        const { defaultVehicleCatalog } = await import("@virtual-bilimora/game-config");
        expect(vehicleCatalogSchema.safeParse(defaultVehicleCatalog).success).toBe(true);
        expect(
          playerVehicleStateSchema.safeParse({
            vehicleId: "bilimora-auto-01",
            worldId: "bilimora",
            position: { x: 3, y: 0.8, z: -4 },
            rotationY: 1.2,
            health: 95,
          }).success,
        ).toBe(true);
      });

      it("rejects malformed vehicle configuration and out-of-bounds health", async () => {
        const { defaultVehicleCatalog } = await import("@virtual-bilimora/game-config");
        expect(
          vehicleConfigSchema.safeParse({
            ...defaultVehicleCatalog[0],
            mass: Number.POSITIVE_INFINITY,
          }).success,
        ).toBe(false);
        expect(
          playerVehicleStateSchema.safeParse({
            vehicleId: "bilimora-auto-01",
            worldId: "bilimora",
            position: { x: 0, y: 1, z: 0 },
            rotationY: 0,
            health: 101,
          }).success,
        ).toBe(false);
      });
    });

    it("rejects malformed interaction ranges and dialogue", () => {
      const base = {
        id: "guide",
        worldId: "bilimora",
        kind: "inspect",
        displayName: "Guide",
        prompt: "Inspect",
        category: "Landmark",
        description: "A sample target",
        source: "gameplay-demo",
        range: 11,
      };
      expect(worldInteractionMetadataSchema.safeParse(base).success).toBe(false);
      expect(
        worldInteractionMetadataSchema.safeParse({
          ...base,
          kind: "talk",
          range: 3,
          dialogue: [{ speaker: "", text: "Hello" }],
        }).success,
      ).toBe(false);
    });
  });

  it("rejects reversed bounds and unclosed OSM polygon rings", () => {
    expect(
      worldMapConfigSchema.safeParse({
        ...mapConfig,
        geographicBounds: { ...mapConfig.geographicBounds, west: 73 },
      }).success,
    ).toBe(false);
    expect(
      mapFeatureCollectionSchema.safeParse({
        ...roadCollection,
        features: [
          {
            ...roadCollection.features[0],
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [72.968, 20.767],
                  [72.969, 20.767],
                  [72.969, 20.768],
                  [72.968, 20.768],
                ],
              ],
            },
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects malformed and out-of-range map coordinates", () => {
    expect(
      mapFeatureCollectionSchema.safeParse({
        ...roadCollection,
        features: [
          {
            ...roadCollection.features[0],
            geometry: {
              type: "LineString",
              coordinates: [
                [72.968, 20.767],
                [181, 20.768],
              ],
            },
          },
        ],
      }).success,
    ).toBe(false);
  });
});
