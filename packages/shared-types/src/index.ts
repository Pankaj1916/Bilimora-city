export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export type GameCoordinate = Vector3;

export interface EnvironmentConfiguration {
  timeOfDay: string;
  ambientLightIntensity: number;
  sunlightIntensity: number;
  fogNear: number;
  fogFar: number;
  groundColor: string;
  skyColor: string;
}

export interface WorldSpawnPoint {
  id: string;
  worldId: string;
  name: string;
  position: GameCoordinate;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorldConfig {
  worldId: string;
  worldName: string;
  version: string;
  coordinateSystem: "right-handed-y-up";
  initialSpawnPosition: GameCoordinate;
  environmentConfiguration: EnvironmentConfiguration;
}

export interface GeographicCoordinate {
  latitude: number;
  longitude: number;
}

export interface GeographicBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface WorldCoordinateBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type MapFeatureLayer =
  "roads" | "railways" | "buildings" | "greenAreas" | "waterBodies" | "landmarks";

export type MapPosition = [longitude: number, latitude: number];

export type MapGeometry =
  | { type: "Point"; coordinates: MapPosition }
  | { type: "LineString"; coordinates: MapPosition[] }
  | { type: "Polygon"; coordinates: MapPosition[][] };

export interface MapFeatureProperties {
  layer: MapFeatureLayer;
  tags: Record<string, string>;
  nodeIds?: string[];
}

export interface MapFeature {
  type: "Feature";
  id: string;
  osmType: "node" | "way";
  geometry: MapGeometry;
  properties: MapFeatureProperties;
}

export interface MapFeatureCollection {
  type: "FeatureCollection";
  features: MapFeature[];
}

export interface WorldMapConfig {
  worldId: string;
  worldName: string;
  regionName: string;
  origin: GeographicCoordinate;
  coordinateSystem: "local-tangent-plane-east-north-meters";
  geographicBounds: GeographicBounds;
  worldBounds: WorldCoordinateBounds;
  spawnAnchor: GeographicCoordinate;
  datasetVersion: string;
  assetUrl: string;
  supportedLayers: MapFeatureLayer[];
}

export interface WorldMapFeatureCounts {
  roads: number;
  railways: number;
  buildings: number;
  greenAreas: number;
  waterBodies: number;
  landmarks: number;
}

export interface WorldMapBuildingAttributeCounts {
  footprints: number;
  osmHeights: number;
  estimatedHeights: number;
  osmFloorCounts: number;
  estimatedFloorCounts: number;
}

export interface WorldMapMetadata {
  worldId: string;
  datasetVersion: string;
  source: "OpenStreetMap";
  sourceUrl: string;
  attribution: string;
  license: "ODbL-1.0";
  retrievedAt: string;
  featureCounts: WorldMapFeatureCounts;
  buildingAttributes: WorldMapBuildingAttributeCounts;
}

export type InteractionKind =
  "inspect" | "read" | "talk" | "sit" | "open" | "close" | "enter" | "use" | "exit" | "vehicle";

export interface InteractionDialogueChoice {
  label: string;
  response: string;
}

export interface InteractionDialogueLine {
  speaker: string;
  text: string;
  choices?: InteractionDialogueChoice[];
}

export interface WorldInteractionBase {
  id: string;
  worldId: string;
  displayName: string;
  prompt: string;
  category: string;
  description: string;
  source: "gameplay-demo" | "OpenStreetMap";
  range: number;
  placement?: { x: number; z: number };
  geographicPosition?: GeographicCoordinate;
}

export type WorldInteractionMetadata =
  | (WorldInteractionBase & { kind: "inspect" | "read" })
  | (WorldInteractionBase & { kind: "talk"; dialogue: InteractionDialogueLine[] })
  | (WorldInteractionBase & { kind: "sit" })
  | (WorldInteractionBase & { kind: "open" | "close"; doorId: string; locked?: boolean })
  | (WorldInteractionBase & {
      kind: "enter";
      doorId: string;
      enterable: true;
      interiorId: "sample-room";
    })
  | (WorldInteractionBase & { kind: "use"; message: string })
  | (WorldInteractionBase & { kind: "exit"; doorId: string; interiorId: "sample-room" })
  | (WorldInteractionBase & { kind: "vehicle"; vehicleId: string });

export type VehicleCategory = "car" | "motorcycle" | "auto-rickshaw";
export type VehicleCameraMode = "follow" | "driver";

export interface VehicleDimensions {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  wheelRadius: number;
}

export interface VehicleConfig {
  id: string;
  worldId: string;
  category: VehicleCategory;
  displayName: string;
  modelReference: "procedural";
  maxSpeedKph: number;
  maxReverseSpeedKph: number;
  acceleration: number;
  brakingForce: number;
  steeringSensitivity: number;
  mass: number;
  health: number;
  dimensions: VehicleDimensions;
}

export interface PlayerVehicleState {
  vehicleId: string;
  worldId: string;
  position: GameCoordinate;
  rotationY: number;
  health: number;
  updatedAt?: string;
}

export type MissionCategory =
  "exploration" | "delivery" | "interaction" | "driving" | "collection" | "multi-step";

export type MissionDifficulty = "easy" | "medium" | "hard";
export type MissionStatus =
  "available" | "locked" | "active" | "completed" | "failed" | "abandoned";
export type MissionObjectiveStatus = "pending" | "active" | "completed" | "failed";
export type MissionObjectiveType =
  | "reach-location"
  | "interact-with-object"
  | "inspect-landmark"
  | "enter-building"
  | "collect-item"
  | "deliver-item"
  | "enter-vehicle"
  | "reach-vehicle-checkpoint"
  | "complete-mission";

interface MissionObjectiveBase {
  id: string;
  description: string;
  requiredProgress: number;
}

export type MissionObjectiveDefinition =
  | (MissionObjectiveBase & {
      type: "reach-location" | "reach-vehicle-checkpoint";
      targetId: string;
      location: GameCoordinate;
      radius: number;
    })
  | (MissionObjectiveBase & {
      type: "interact-with-object" | "inspect-landmark" | "enter-building";
      targetId: string;
      location: GameCoordinate;
      radius: number;
    })
  | (MissionObjectiveBase & {
      type: "collect-item" | "deliver-item";
      targetId: string;
      itemId: string;
      location: GameCoordinate;
      radius: number;
    })
  | (MissionObjectiveBase & {
      type: "enter-vehicle";
      requiredVehicleCategory?: VehicleCategory;
    })
  | (MissionObjectiveBase & { type: "complete-mission"; missionId: string });

export interface MissionRewardConfiguration {
  experience: number;
  unlockMissionIds: string[];
  achievementFlags: string[];
}

export interface MissionDefinition {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: MissionCategory;
  difficulty: MissionDifficulty;
  estimatedMinutes: number;
  startLocation: GameCoordinate;
  objectives: MissionObjectiveDefinition[];
  rewards: MissionRewardConfiguration;
  prerequisites: string[];
  minimumPlayerLevel: number;
  repeatable: boolean;
  abandonable: boolean;
  expiresAt?: string;
}

export interface MissionObjectiveProgress {
  objectiveId: string;
  status: MissionObjectiveStatus;
  currentProgress: number;
  requiredProgress: number;
}

export interface PlayerMission {
  id: string;
  mission: MissionDefinition;
  status: MissionStatus;
  objectives: MissionObjectiveProgress[];
  tracked: boolean;
  attempt: number;
  acceptedAt: string;
  completedAt: string | null;
}

export interface MissionListItem {
  mission: MissionDefinition;
  status: MissionStatus;
  currentAttempt: PlayerMission | null;
}

export interface PlayerProgression {
  experience: number;
  level: number;
  experienceToNextLevel: number;
  completedMissionCount: number;
}

export type MissionGameplayEventType =
  | "reach-location"
  | "interact"
  | "inspect"
  | "enter-building"
  | "collect-item"
  | "deliver-item"
  | "enter-vehicle"
  | "vehicle-checkpoint";

export interface MissionGameplayEvent {
  eventId: string;
  objectiveId: string;
  eventType: MissionGameplayEventType;
  targetId?: string;
  itemId?: string;
  vehicleId?: string;
}

export interface WorldMapBounds {
  worldId: string;
  datasetVersion: string;
  geographicBounds: GeographicBounds;
  worldBounds: WorldCoordinateBounds;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
}

const earthRadiusMeters = 6_371_008.8;

export function latLonToWorld(
  coordinate: GeographicCoordinate,
  origin: GeographicCoordinate,
): { x: number; z: number } {
  const latitudeRadians = (origin.latitude * Math.PI) / 180;
  const metersPerDegreeLatitude = (Math.PI / 180) * earthRadiusMeters;
  const metersPerDegreeLongitude = metersPerDegreeLatitude * Math.cos(latitudeRadians);

  return {
    x: (coordinate.longitude - origin.longitude) * metersPerDegreeLongitude,
    z: (origin.latitude - coordinate.latitude) * metersPerDegreeLatitude,
  };
}

export function worldToLatLon(
  coordinate: { x: number; z: number },
  origin: GeographicCoordinate,
): GeographicCoordinate {
  const metersPerDegreeLatitude = (Math.PI / 180) * earthRadiusMeters;
  const metersPerDegreeLongitude =
    metersPerDegreeLatitude * Math.cos((origin.latitude * Math.PI) / 180);

  return {
    latitude: origin.latitude - coordinate.z / metersPerDegreeLatitude,
    longitude: origin.longitude + coordinate.x / metersPerDegreeLongitude,
  };
}

export function calculateDistance(start: GeographicCoordinate, end: GeographicCoordinate): number {
  const radians = Math.PI / 180;
  const latitudeDelta = (end.latitude - start.latitude) * radians;
  const longitudeDelta = (end.longitude - start.longitude) * radians;
  const startLatitude = start.latitude * radians;
  const endLatitude = end.latitude * radians;
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2;

  return 2 * earthRadiusMeters * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function calculateWorldBounds(
  geographicBounds: GeographicBounds,
  origin: GeographicCoordinate,
): WorldCoordinateBounds {
  const corners = [
    latLonToWorld({ latitude: geographicBounds.south, longitude: geographicBounds.west }, origin),
    latLonToWorld({ latitude: geographicBounds.south, longitude: geographicBounds.east }, origin),
    latLonToWorld({ latitude: geographicBounds.north, longitude: geographicBounds.west }, origin),
    latLonToWorld({ latitude: geographicBounds.north, longitude: geographicBounds.east }, origin),
  ];

  return {
    minX: Math.min(...corners.map((corner) => corner.x)),
    maxX: Math.max(...corners.map((corner) => corner.x)),
    minZ: Math.min(...corners.map((corner) => corner.z)),
    maxZ: Math.max(...corners.map((corner) => corner.z)),
  };
}
