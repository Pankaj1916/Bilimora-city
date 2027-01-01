import { defaultMapGeometryConfig } from "@virtual-bilimora/game-config";
import { latLonToWorld } from "@virtual-bilimora/shared-types";
import type {
  GameCoordinate,
  GeographicCoordinate,
  MapFeatureCollection,
  VehicleConfig,
  WorldCoordinateBounds,
} from "@virtual-bilimora/shared-types";
import type { VehicleSpawnPoint } from "./VehicleTypes";
import { isVehicleExitWithinBounds } from "./VehicleTypes";

const drivableClasses = new Set([
  "motorway",
  "trunk",
  "primary",
  "secondary",
  "tertiary",
  "residential",
  "unclassified",
  "service",
  "living_street",
]);

interface RoadRoute {
  points: GameCoordinate[];
  cumulative: number[];
  length: number;
  nearestDistance: number;
  nearestAlong: number;
  roadWidth: number;
}

function interpolateRoute(route: RoadRoute, distance: number) {
  const clamped = Math.max(0, Math.min(route.length, distance));
  for (let index = 1; index < route.points.length; index += 1) {
    const start = route.points[index - 1];
    const end = route.points[index];
    const segmentStart = route.cumulative[index - 1];
    const segmentEnd = route.cumulative[index];
    if (!start || !end || segmentStart === undefined || segmentEnd === undefined) continue;
    const segmentLength = segmentEnd - segmentStart;
    if (clamped > segmentEnd && index < route.points.length - 1) continue;
    const amount = segmentLength ? (clamped - segmentStart) / segmentLength : 0;
    return {
      x: start.x + (end.x - start.x) * amount,
      z: start.z + (end.z - start.z) * amount,
      tangentX: segmentLength ? (end.x - start.x) / segmentLength : 1,
      tangentZ: segmentLength ? (end.z - start.z) / segmentLength : 0,
    };
  }
  const finalPoint = route.points[route.points.length - 1];
  return finalPoint ? { x: finalPoint.x, z: finalPoint.z, tangentX: 1, tangentZ: 0 } : null;
}

function makeRoute(
  coordinates: number[][],
  origin: GeographicCoordinate,
  anchor: GameCoordinate,
  roadWidth: number,
): RoadRoute | null {
  const points = coordinates.map(([longitude, latitude]) => {
    const world = latLonToWorld({ longitude: longitude!, latitude: latitude! }, origin);
    return { ...world, y: 0 };
  });
  if (points.length < 2) return null;
  const cumulative = [0];
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]!;
    const current = points[index]!;
    cumulative.push(
      cumulative[index - 1]! + Math.hypot(current.x - previous.x, current.z - previous.z),
    );
  }
  const length = cumulative[cumulative.length - 1] ?? 0;
  if (!Number.isFinite(length) || length < 24) return null;

  let nearestDistance = Number.POSITIVE_INFINITY;
  let nearestAlong = 0;
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1]!;
    const end = points[index]!;
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const segmentLengthSquared = dx * dx + dz * dz;
    const amount = segmentLengthSquared
      ? Math.max(
          0,
          Math.min(
            1,
            ((anchor.x - start.x) * dx + (anchor.z - start.z) * dz) / segmentLengthSquared,
          ),
        )
      : 0;
    const x = start.x + amount * dx;
    const z = start.z + amount * dz;
    const distance = Math.hypot(anchor.x - x, anchor.z - z);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestAlong = cumulative[index - 1]! + amount * Math.sqrt(segmentLengthSquared);
    }
  }
  return { points, cumulative, length, nearestDistance, nearestAlong, roadWidth };
}

function roadWidth(highway: string): number {
  return (
    defaultMapGeometryConfig.roadWidthsMeters[
      highway as keyof typeof defaultMapGeometryConfig.roadWidthsMeters
    ] ?? defaultMapGeometryConfig.roadWidthsMeters.default
  );
}

export function findVehicleSpawnPoints(
  features: MapFeatureCollection,
  origin: GeographicCoordinate,
  anchor: GameCoordinate,
  vehicles: VehicleConfig[],
  bounds: WorldCoordinateBounds,
): VehicleSpawnPoint[] {
  const routes = features.features.flatMap((feature) => {
    const highway = feature.properties.tags.highway;
    if (
      feature.properties.layer !== "roads" ||
      !highway ||
      !drivableClasses.has(highway) ||
      feature.geometry.type !== "LineString"
    ) {
      return [];
    }
    const route = makeRoute(feature.geometry.coordinates, origin, anchor, roadWidth(highway));
    return route && route.nearestDistance <= 80 ? [route] : [];
  });
  routes.sort(
    (first, second) =>
      first.nearestDistance - second.nearestDistance || second.length - first.length,
  );
  const route = routes.find(
    (candidate) => candidate.nearestAlong >= 12 && candidate.length - candidate.nearestAlong >= 12,
  );
  if (!route) return [];

  const direction = route.length - route.nearestAlong >= 12 ? 1 : route.nearestAlong >= 12 ? -1 : 1;
  const offsets =
    vehicles.length === 1
      ? [0]
      : vehicles.map((_, index) => (index - (vehicles.length - 1) / 2) * 8);
  const placements: VehicleSpawnPoint[] = [];
  for (let index = 0; index < vehicles.length; index += 1) {
    const vehicle = vehicles[index];
    if (!vehicle) continue;
    const point = interpolateRoute(route, route.nearestAlong + (offsets[index] ?? 0) * direction);
    if (!point) continue;
    const tangentLength = Math.hypot(point.tangentX, point.tangentZ) || 1;
    const normalX = point.tangentZ / tangentLength;
    const normalZ = -point.tangentX / tangentLength;
    const shoulderOffset = Math.max(0, route.roadWidth / 2 - vehicle.dimensions.width / 2 - 0.35);
    const position: GameCoordinate = {
      x: point.x + normalX * shoulderOffset,
      y: Math.max(0.85, vehicle.dimensions.height / 2 + 0.08),
      z: point.z + normalZ * shoulderOffset,
    };
    if (!isVehicleExitWithinBounds(position, bounds)) continue;
    placements.push({
      vehicleId: vehicle.id,
      position,
      rotationY: Math.atan2(-point.tangentX, -point.tangentZ),
    });
  }
  return placements;
}
