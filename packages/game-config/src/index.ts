import type { EnvironmentConfiguration, WorldConfig } from "@virtual-bilimora/shared-types";
import { calculateWorldBounds } from "@virtual-bilimora/shared-types";
import type {
  GeographicBounds,
  WorldMapConfig,
  WorldMapMetadata,
} from "@virtual-bilimora/shared-types";
import { createDefaultMissionCatalog } from "./missions.js";
import { generatedBilimoraMapData } from "./bilimora-map-generated.js";

export const defaultCameraConfig = {
  fov: 55,
  near: 0.1,
  far: 2500,
  position: [0, 4.5, 8] as const,
  distance: 9,
  height: 1.25,
  sensitivity: 0.0025,
  smoothing: 11,
  minDistance: 4.5,
  maxDistance: 16,
  minPitch: -0.08,
  maxPitch: 0.78,
};

export const defaultRendererConfig = {
  antialias: true,
  shadows: true,
  toneMapping: "aces",
  exposure: 1.05,
  dpr: { low: 1, medium: 1.5, high: 2 } as const,
};

export const defaultPhysicsConfig = {
  gravity: [0, -9.81, 0] as const,
  groundLevel: 0,
  fixedTimeStep: 1 / 60,
  description: "Rapier gravity, a capsule player collider, and static map colliders.",
};

export const defaultMapGeometryConfig = {
  roadWidthsMeters: {
    motorway: 13,
    motorway_link: 8,
    trunk: 12,
    trunk_link: 8,
    primary: 10,
    primary_link: 7,
    secondary: 8,
    secondary_link: 6,
    tertiary: 6.5,
    tertiary_link: 5,
    residential: 5.2,
    service: 3.5,
    unclassified: 4.2,
    living_street: 4.5,
    pedestrian: 3.5,
    cycleway: 1.8,
    bridleway: 2.4,
    corridor: 2.2,
    footway: 1.8,
    path: 1.6,
    steps: 1.6,
    track: 2.5,
    default: 4,
  },
  sidewalkWidthMeters: 1.5,
  sidewalkGapMeters: 0.35,
  railwayBallastWidthMeters: 4,
  narrowGaugeBallastWidthMeters: 2.7,
  railwayGaugeMeters: 1.676,
  narrowGaugeMeters: 1.067,
  estimatedBuildingHeightMetersByType: {
    house: 6.5,
    residential: 7.5,
    apartments: 12,
    commercial: 9,
    retail: 6,
    industrial: 8,
    school: 8,
    hospital: 10,
    church: 10,
    mosque: 10,
    default: 6,
  },
  assumedFloorHeightMeters: 3,
};

export const defaultTownEnvironmentConfig = {
  building: {
    floorHeightMeters: 2.8,
    facadeDepthMeters: 0.08,
    windowWidthMeters: 0.72,
    windowHeightMeters: 0.92,
    parapetHeightMeters: 0.55,
  },
  streets: {
    inferredFootpathRoadClasses: ["primary", "secondary", "tertiary"] as const,
    markingRoadClasses: ["primary", "secondary", "tertiary"] as const,
    markingDashMeters: 3.2,
    markingGapMeters: 5.2,
    markingWidthMeters: 0.12,
  },
  props: {
    primaryLightSpacingMeters: 48,
    secondaryLightSpacingMeters: 58,
    tertiaryLightSpacingMeters: 68,
    residentialLightSpacingMeters: 92,
    utilityPoleSpacingMeters: 64,
    placementClearanceMeters: 2.6,
    maxStreetLights: 160,
    maxUtilityPoles: 180,
  },
  vegetation: {
    density: 0.58,
    roadsideSpacingMeters: 46,
    minimumBuildingClearanceMeters: 3.5,
    minimumRoadClearanceMeters: 2.4,
    maxTrees: 140,
  },
  audio: {
    defaultVolume: 0.3,
    ambientLowPassHz: 720,
    ambientGain: 0.12,
    humFrequencyHz: 57,
  },
} as const;

export const defaultPlayerConfig = {
  capsuleRadius: 0.34,
  capsuleHalfHeight: 0.56,
  walkSpeed: 3.8,
  runSpeed: 6.5,
  acceleration: 18,
  deceleration: 22,
  jumpVelocity: 5.4,
  groundProbeDistance: 0.18,
};

export const defaultEnvironmentConfiguration: EnvironmentConfiguration = {
  timeOfDay: "morning",
  ambientLightIntensity: 0.65,
  sunlightIntensity: 2.1,
  fogNear: 180,
  fogFar: 1600,
  groundColor: "#b4a47f",
  skyColor: "#a8cde2",
};

export const defaultWorldConfig: WorldConfig = {
  worldId: "bilimora",
  worldName: "Virtual Bilimora",
  version: "0.1.0",
  coordinateSystem: "right-handed-y-up",
  initialSpawnPosition: { x: 0, y: 1, z: 0 },
  environmentConfiguration: defaultEnvironmentConfiguration,
};

const bilimoraGeographicBounds: GeographicBounds = {
  west: 72.944,
  south: 20.744,
  east: 72.994,
  north: 20.79,
};

export const defaultBilimoraMapConfig: WorldMapConfig = {
  worldId: defaultWorldConfig.worldId,
  worldName: defaultWorldConfig.worldName,
  regionName: "Bilimora, Navsari District",
  origin: { latitude: 20.7671693, longitude: 72.9693451 },
  coordinateSystem: "local-tangent-plane-east-north-meters",
  geographicBounds: bilimoraGeographicBounds,
  worldBounds: calculateWorldBounds(bilimoraGeographicBounds, {
    latitude: 20.7671693,
    longitude: 72.9693451,
  }),
  spawnAnchor: { latitude: 20.76835852, longitude: 72.97083384 },
  datasetVersion: generatedBilimoraMapData.datasetVersion,
  assetUrl: "/maps/bilimora-central.geojson",
  supportedLayers: ["roads", "railways", "buildings", "greenAreas", "waterBodies", "landmarks"],
};

export { experiencePerLevel, experienceToNextLevel, levelForExperience } from "./missions.js";
export const defaultMissionCatalog = createDefaultMissionCatalog(defaultBilimoraMapConfig);

export const defaultBilimoraMapMetadata: WorldMapMetadata = {
  worldId: defaultBilimoraMapConfig.worldId,
  datasetVersion: defaultBilimoraMapConfig.datasetVersion,
  source: "OpenStreetMap",
  sourceUrl: "https://api.openstreetmap.org/api/0.6/map?bbox=72.944,20.744,72.994,20.79",
  attribution: "© OpenStreetMap contributors",
  license: "ODbL-1.0",
  retrievedAt: generatedBilimoraMapData.retrievedAt,
  featureCounts: generatedBilimoraMapData.featureCounts,
  buildingAttributes: generatedBilimoraMapData.buildingAttributes,
} as const;

export { defaultInteractionCatalog } from "./interaction-catalog.js";
export { defaultVehicleCatalog } from "./vehicle-catalog.js";
