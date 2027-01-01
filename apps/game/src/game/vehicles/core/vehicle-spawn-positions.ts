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
import { getGroundedVehicleCenterY, isVehicleExitWithinBounds } from "./VehicleTypes";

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

interface BuildingFootprint {
  points: GameCoordinate[];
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

function buildingFootprints(
  features: MapFeatureCollection,
  origin: GeographicCoordinate,
): BuildingFootprint[] {
  return features.features.flatMap((feature) => {
    if (feature.properties.layer !== "buildings" || feature.geometry.type !== "Polygon") return [];
    const ring = feature.geometry.coordinates[0];
    if (!ring || ring.length < 4) return [];
    return [
      {
        points: ring.map(([longitude, latitude]) => ({
          ...latLonToWorld({ longitude, latitude }, origin),
          y: 0,
        })),
      },
    ];
  });
}

function distanceToSegment(
  point: GameCoordinate,
  start: GameCoordinate,
  end: GameCoordinate,
): number {
  const deltaX = end.x - start.x;
  const deltaZ = end.z - start.z;
  const lengthSquared = deltaX * deltaX + deltaZ * deltaZ;
  const factor =
    lengthSquared === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((point.x - start.x) * deltaX + (point.z - start.z) * deltaZ) / lengthSquared),
        );
  return Math.hypot(
    point.x - (start.x + deltaX * factor),
    point.z - (start.z + deltaZ * factor),
  );
}

function pointInsideFootprint(point: GameCoordinate, footprint: BuildingFootprint): boolean {
  let inside = false;
  for (let index = 0, previousIndex = footprint.points.length - 1; index < footprint.points.length; ) {
    const current = footprint.points[index];
    const previous = footprint.points[previousIndex];
    if (!current || !previous) {
      previousIndex = index;
      index += 1;
      continue;
    }
    if (
      (current.z > point.z) !== (previous.z > point.z) &&
      point.x <
        ((previous.x - current.x) * (point.z - current.z)) / (previous.z - current.z) +
          current.x
    ) {
      inside = !inside;
    }
    previousIndex = index;
    index += 1;
  }
  return inside;
}

function hasBuildingClearance(
  position: GameCoordinate,
  vehicle: VehicleConfig,
  footprints: BuildingFootprint[],
): boolean {
  const clearance = Math.hypot(vehicle.dimensions.length / 2, vehicle.dimensions.width / 2) + 0.5;
  return footprints.every((footprint) => {
    if (pointInsideFootprint(position, footprint)) return false;
    for (let index = 1; index < footprint.points.length; index += 1) {
      const start = footprint.points[index - 1];
      const end = footprint.points[index];
      if (start && end && distanceToSegment(position, start, end) < clearance) return false;
    }
    return true;
  });
}

function vehiclePlacementsForRoute(
  route: RoadRoute,
  vehicles: VehicleConfig[],
  bounds: WorldCoordinateBounds,
  footprints: BuildingFootprint[],
): VehicleSpawnPoint[] {
  const direction = route.length - route.nearestAlong >= 12 ? 1 : -1;
  const placements: VehicleSpawnPoint[] = [];
  for (let index = 0; index < vehicles.length; index += 1) {
    const vehicle = vehicles[index];
    if (!vehicle) continue;
    const offset = (index - (vehicles.length - 1) / 2) * 8;
    const point = interpolateRoute(route, route.nearestAlong + offset * direction);
    if (!point) continue;
    const normalX = point.tangentZ;
    const normalZ = -point.tangentX;
    const shoulderOffset = Math.max(0, route.roadWidth / 2 - vehicle.dimensions.width / 2 - 0.35);
    const position: GameCoordinate = {
      x: point.x + normalX * shoulderOffset,
      y: getGroundedVehicleCenterY(vehicle),
      z: point.z + normalZ * shoulderOffset,
    };
    const spawnRadius = Math.hypot(vehicle.dimensions.length / 2, vehicle.dimensions.width / 2);
    const overlapsVehicle = placements.some((placement) => {
      const other = vehicles.find(({ id }) => id === placement.vehicleId);
      if (!other) return false;
      const otherRadius = Math.hypot(other.dimensions.length / 2, other.dimensions.width / 2);
      return Math.hypot(position.x - placement.position.x, position.z - placement.position.z) <
        spawnRadius + otherRadius + 0.6;
    });
    if (
      !isVehicleExitWithinBounds(position, bounds) ||
      !hasBuildingClearance(position, vehicle, footprints) ||
      overlapsVehicle
    ) {
      continue;
    }
    placements.push({
      vehicleId: vehicle.id,
      position,
      rotationY: Math.atan2(-point.tangentX, -point.tangentZ),
    });
  }
  return placements;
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
  const footprints = buildingFootprints(features, origin);
  let bestPlacements: VehicleSpawnPoint[] = [];
  for (const route of routes) {
    if (route.nearestAlong < 12 || route.length - route.nearestAlong < 12) continue;
    const placements = vehiclePlacementsForRoute(route, vehicles, bounds, footprints);
    if (placements.length > bestPlacements.length) bestPlacements = placements;
    if (placements.length === vehicles.length) return placements;
  }
  return bestPlacements;
}
