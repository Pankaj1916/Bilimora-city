import { z } from "zod";
import type {
  MapFeatureLayer,
  PlayerVehicleState,
  VehicleConfig,
  WorldMapBounds,
  WorldMapConfig,
  WorldMapMetadata,
  WorldInteractionMetadata,
  MissionDefinition,
} from "@virtual-bilimora/shared-types";

export const vector3Schema = z
  .object({
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite(),
  })
  .strict();

const missionObjectiveBaseSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9][a-z0-9-]*$/),
  description: z.string().min(1).max(240),
  requiredProgress: z.number().int().min(1).max(10_000),
});

export const missionObjectiveSchema = z.discriminatedUnion("type", [
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("reach-location"),
      targetId: z.string().min(1).max(96),
      location: vector3Schema,
      radius: z.number().positive().max(100),
    })
    .strict(),
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("reach-vehicle-checkpoint"),
      targetId: z.string().min(1).max(96),
      location: vector3Schema,
      radius: z.number().positive().max(100),
    })
    .strict(),
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("interact-with-object"),
      targetId: z.string().min(1).max(96),
      location: vector3Schema,
      radius: z.number().positive().max(20),
    })
    .strict(),
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("inspect-landmark"),
      targetId: z.string().min(1).max(96),
      location: vector3Schema,
      radius: z.number().positive().max(20),
    })
    .strict(),
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("enter-building"),
      targetId: z.string().min(1).max(96),
      location: vector3Schema,
      radius: z.number().positive().max(20),
    })
    .strict(),
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("collect-item"),
      targetId: z.string().min(1).max(96),
      itemId: z.string().min(1).max(64),
      location: vector3Schema,
      radius: z.number().positive().max(20),
    })
    .strict(),
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("deliver-item"),
      targetId: z.string().min(1).max(96),
      itemId: z.string().min(1).max(64),
      location: vector3Schema,
      radius: z.number().positive().max(20),
    })
    .strict(),
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("enter-vehicle"),
      requiredVehicleCategory: z.enum(["car", "motorcycle", "auto-rickshaw"]).optional(),
    })
    .strict(),
  missionObjectiveBaseSchema
    .extend({
      type: z.literal("complete-mission"),
      missionId: z.string().min(1).max(64),
    })
    .strict(),
]);

export const missionDefinitionSchema: z.ZodType<MissionDefinition> = z
  .object({
    id: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9][a-z0-9-]*$/),
    slug: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9][a-z0-9-]*$/),
    title: z.string().min(1).max(120),
    description: z.string().min(1).max(1200),
    category: z.enum([
      "exploration",
      "delivery",
      "interaction",
      "driving",
      "collection",
      "multi-step",
    ]),
    difficulty: z.enum(["easy", "medium", "hard"]),
    estimatedMinutes: z.number().int().min(1).max(600),
    startLocation: vector3Schema,
    objectives: z.array(missionObjectiveSchema).min(1).max(30),
    rewards: z
      .object({
        experience: z.number().int().min(0).max(100_000),
        unlockMissionIds: z.array(z.string().min(1).max(64)).max(30),
        achievementFlags: z.array(z.string().min(1).max(64)).max(30),
      })
      .strict(),
    prerequisites: z.array(z.string().min(1).max(64)).max(30),
    minimumPlayerLevel: z.number().int().min(1).max(1000),
    repeatable: z.boolean(),
    abandonable: z.boolean(),
    expiresAt: z.string().datetime().optional(),
  })
  .strict()
  .superRefine((mission, context) => {
    const objectiveIds = new Set<string>();
    for (const [index, objective] of mission.objectives.entries()) {
      if (objectiveIds.has(objective.id)) {
        context.addIssue({
          code: "custom",
          path: ["objectives", index, "id"],
          message: "Objective ids must be unique within a mission",
        });
      }
      objectiveIds.add(objective.id);
    }
    if (new Set(mission.prerequisites).size !== mission.prerequisites.length) {
      context.addIssue({
        code: "custom",
        path: ["prerequisites"],
        message: "Mission prerequisites must be unique",
      });
    }
  });

export const environmentConfigurationSchema = z
  .object({
    timeOfDay: z.string().min(1),
    ambientLightIntensity: z.number().nonnegative(),
    sunlightIntensity: z.number().nonnegative(),
    fogNear: z.number().nonnegative(),
    fogFar: z.number().positive(),
    groundColor: z.string().regex(/^#[\da-f]{6}$/i),
    skyColor: z.string().regex(/^#[\da-f]{6}$/i),
  })
  .refine((environment) => environment.fogFar > environment.fogNear, {
    message: "fogFar must be greater than fogNear",
    path: ["fogFar"],
  });

export const worldConfigSchema = z
  .object({
    worldId: z.string().min(1),
    worldName: z.string().min(1),
    version: z.string().min(1),
    coordinateSystem: z.literal("right-handed-y-up"),
    initialSpawnPosition: vector3Schema,
    environmentConfiguration: environmentConfigurationSchema,
  })
  .strict();

export const worldSpawnPointSchema = z
  .object({
    id: z.string().min(1),
    worldId: z.string().min(1),
    name: z.string().min(1),
    position: vector3Schema,
    createdAt: z.string().datetime().optional(),
    updatedAt: z.string().datetime().optional(),
  })
  .strict();

export const apiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z
    .object({
      success: z.boolean(),
      data: dataSchema.optional(),
      error: z
        .object({
          code: z.string(),
          message: z.string(),
          details: z.unknown().optional(),
        })
        .optional(),
      timestamp: z.string().datetime(),
    })
    .strict();

const interactionBaseSchema = z.object({
  id: z.string().min(1).max(64),
  worldId: z.string().min(1).max(64),
  displayName: z.string().min(1).max(120),
  prompt: z.string().min(1).max(80),
  category: z.string().min(1).max(80),
  description: z.string().max(1000),
  source: z.enum(["gameplay-demo", "OpenStreetMap"]),
  range: z.number().finite().positive().max(10),
  placement: z.object({ x: z.number().finite(), z: z.number().finite() }).strict().optional(),
  geographicPosition: z
    .object({
      latitude: z.number().finite().min(-90).max(90),
      longitude: z.number().finite().min(-180).max(180),
    })
    .strict()
    .optional(),
});

const interactionDialogueChoiceSchema = z
  .object({ label: z.string().min(1).max(80), response: z.string().min(1).max(500) })
  .strict();
const interactionDialogueLineSchema = z
  .object({
    speaker: z.string().min(1).max(80),
    text: z.string().min(1).max(1000),
    choices: z.array(interactionDialogueChoiceSchema).max(6).optional(),
  })
  .strict();

export const worldInteractionMetadataSchema: z.ZodType<WorldInteractionMetadata> =
  z.discriminatedUnion("kind", [
    interactionBaseSchema.extend({ kind: z.literal("inspect") }).strict(),
    interactionBaseSchema.extend({ kind: z.literal("read") }).strict(),
    interactionBaseSchema
      .extend({
        kind: z.literal("talk"),
        dialogue: z.array(interactionDialogueLineSchema).min(1).max(20),
      })
      .strict(),
    interactionBaseSchema.extend({ kind: z.literal("sit") }).strict(),
    interactionBaseSchema
      .extend({
        kind: z.literal("open"),
        doorId: z.string().min(1).max(64),
        locked: z.boolean().optional(),
      })
      .strict(),
    interactionBaseSchema
      .extend({
        kind: z.literal("close"),
        doorId: z.string().min(1).max(64),
        locked: z.boolean().optional(),
      })
      .strict(),
    interactionBaseSchema
      .extend({
        kind: z.literal("enter"),
        doorId: z.string().min(1).max(64),
        enterable: z.literal(true),
        interiorId: z.literal("sample-room"),
      })
      .strict(),
    interactionBaseSchema
      .extend({ kind: z.literal("use"), message: z.string().min(1).max(500) })
      .strict(),
    interactionBaseSchema
      .extend({
        kind: z.literal("exit"),
        doorId: z.string().min(1).max(64),
        interiorId: z.literal("sample-room"),
      })
      .strict(),
    interactionBaseSchema
      .extend({ kind: z.literal("vehicle"), vehicleId: z.string().min(1).max(64) })
      .strict(),
  ]);

export const worldInteractionCatalogSchema = z.array(worldInteractionMetadataSchema).max(500);

export const vehicleConfigSchema: z.ZodType<VehicleConfig> = z
  .object({
    id: z.string().min(1).max(64),
    worldId: z.string().min(1).max(64),
    category: z.enum(["car", "motorcycle", "auto-rickshaw"]),
    displayName: z.string().min(1).max(100),
    modelReference: z.literal("procedural"),
    maxSpeedKph: z.number().finite().positive().max(250),
    maxReverseSpeedKph: z.number().finite().nonnegative().max(50),
    acceleration: z.number().finite().positive().max(20),
    brakingForce: z.number().finite().positive().max(30),
    steeringSensitivity: z.number().finite().positive().max(2),
    mass: z.number().finite().positive().max(5000),
    health: z.number().int().min(1).max(100),
    dimensions: z
      .object({
        length: z.number().finite().positive().max(8),
        width: z.number().finite().positive().max(3),
        height: z.number().finite().positive().max(4),
        wheelbase: z.number().finite().positive().max(5),
        wheelRadius: z.number().finite().positive().max(1),
      })
      .strict(),
  })
  .strict();

export const vehicleCatalogSchema = z.array(vehicleConfigSchema).min(1).max(100);

export const playerVehicleStateSchema: z.ZodType<PlayerVehicleState> = z
  .object({
    vehicleId: z.string().min(1).max(64),
    worldId: z.string().min(1).max(64),
    position: vector3Schema,
    rotationY: z.number().finite().min(-6.284).max(6.284),
    health: z.number().int().min(0).max(100),
    updatedAt: z.string().datetime().optional(),
  })
  .strict();

const geographicCoordinateSchema = z
  .object({
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
  })
  .strict();

const geographicBoundsSchema = z
  .object({
    west: z.number().finite().min(-180).max(180),
    south: z.number().finite().min(-90).max(90),
    east: z.number().finite().min(-180).max(180),
    north: z.number().finite().min(-90).max(90),
  })
  .strict()
  .refine((bounds) => bounds.west < bounds.east && bounds.south < bounds.north, {
    message: "Geographic bounds must have positive width and height",
  });

const worldCoordinateBoundsSchema = z
  .object({
    minX: z.number().finite(),
    maxX: z.number().finite(),
    minZ: z.number().finite(),
    maxZ: z.number().finite(),
  })
  .strict()
  .refine((bounds) => bounds.minX < bounds.maxX && bounds.minZ < bounds.maxZ, {
    message: "World bounds must have positive width and depth",
  });

const mapFeatureLayerSchema = z.enum([
  "roads",
  "railways",
  "buildings",
  "greenAreas",
  "waterBodies",
  "landmarks",
]) satisfies z.ZodType<MapFeatureLayer>;

const mapPositionSchema = z.tuple([
  z.number().finite().min(-180).max(180),
  z.number().finite().min(-90).max(90),
]);

const mapGeometrySchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Point"), coordinates: mapPositionSchema }).strict(),
  z
    .object({ type: z.literal("LineString"), coordinates: z.array(mapPositionSchema).min(2) })
    .strict(),
  z
    .object({
      type: z.literal("Polygon"),
      coordinates: z
        .array(
          z
            .array(mapPositionSchema)
            .min(4)
            .refine(
              (ring) => ring[0]?.[0] === ring.at(-1)?.[0] && ring[0]?.[1] === ring.at(-1)?.[1],
              { message: "Polygon rings must be closed" },
            ),
        )
        .min(1),
    })
    .strict(),
]);

export const mapFeatureSchema = z
  .object({
    type: z.literal("Feature"),
    id: z.string().min(1),
    osmType: z.enum(["node", "way"]),
    geometry: mapGeometrySchema,
    properties: z
      .object({
        layer: mapFeatureLayerSchema,
        tags: z.record(z.string(), z.string()),
        nodeIds: z.array(z.string().min(1)).optional(),
      })
      .strict(),
  })
  .strict();

export const mapFeatureCollectionSchema = z
  .object({
    type: z.literal("FeatureCollection"),
    features: z.array(mapFeatureSchema).min(1),
  })
  .strict();

export const worldMapConfigSchema: z.ZodType<WorldMapConfig> = z
  .object({
    worldId: z.string().min(1),
    worldName: z.string().min(1),
    regionName: z.string().min(1),
    origin: geographicCoordinateSchema,
    coordinateSystem: z.literal("local-tangent-plane-east-north-meters"),
    geographicBounds: geographicBoundsSchema,
    worldBounds: worldCoordinateBoundsSchema,
    spawnAnchor: geographicCoordinateSchema,
    datasetVersion: z.string().min(1),
    assetUrl: z.string().startsWith("/"),
    supportedLayers: z.array(mapFeatureLayerSchema).min(1),
  })
  .strict();

const mapFeatureCountsSchema = z
  .object({
    roads: z.number().int().nonnegative(),
    railways: z.number().int().nonnegative(),
    buildings: z.number().int().nonnegative(),
    greenAreas: z.number().int().nonnegative(),
    waterBodies: z.number().int().nonnegative(),
    landmarks: z.number().int().nonnegative(),
  })
  .strict();

const buildingAttributeCountsSchema = z
  .object({
    footprints: z.number().int().nonnegative(),
    osmHeights: z.number().int().nonnegative(),
    estimatedHeights: z.number().int().nonnegative(),
    osmFloorCounts: z.number().int().nonnegative(),
    estimatedFloorCounts: z.number().int().nonnegative(),
  })
  .strict()
  .refine(
    (counts) =>
      counts.osmHeights + counts.estimatedHeights === counts.footprints &&
      counts.osmFloorCounts + counts.estimatedFloorCounts === counts.footprints,
    { message: "Every mapped building needs an explicit or estimated height and floor count" },
  );

export const worldMapMetadataSchema: z.ZodType<WorldMapMetadata> = z
  .object({
    worldId: z.string().min(1),
    datasetVersion: z.string().min(1),
    source: z.literal("OpenStreetMap"),
    sourceUrl: z.string().url(),
    attribution: z.string().min(1),
    license: z.literal("ODbL-1.0"),
    retrievedAt: z.string().date(),
    featureCounts: mapFeatureCountsSchema,
    buildingAttributes: buildingAttributeCountsSchema,
  })
  .strict();

export const worldMapBoundsSchema: z.ZodType<WorldMapBounds> = z
  .object({
    worldId: z.string().min(1),
    datasetVersion: z.string().min(1),
    geographicBounds: geographicBoundsSchema,
    worldBounds: worldCoordinateBoundsSchema,
  })
  .strict();
