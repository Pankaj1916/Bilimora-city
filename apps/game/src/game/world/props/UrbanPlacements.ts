import {
  defaultMapGeometryConfig,
  defaultTownEnvironmentConfig,
} from "@virtual-bilimora/game-config";
import type { GeographicCoordinate, MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";

export interface UrbanPlacement {
  x: number;
  z: number;
  yaw: number;
  roadId: string;
  distanceAlongRoad: number;
  variant: number;
}

export interface UrbanEnvironmentPlacements {
  trees: UrbanPlacement[];
  streetLights: UrbanPlacement[];
  utilityPoles: UrbanPlacement[];
}

interface Point2D {
  x: number;
  z: number;
}

interface WorldRoad {
  id: string;
  roadClass: string;
  width: number;
  points: Point2D[];
}

interface BuildingFootprint {
  points: Point2D[];
}

function hashNumber(value: string): number {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function distanceToSegment(point: Point2D, start: Point2D, end: Point2D): number {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSquared = dx * dx + dz * dz;
  const factor =
    lengthSquared === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((point.x - start.x) * dx + (point.z - start.z) * dz) / lengthSquared),
        );
  return Math.hypot(point.x - (start.x + dx * factor), point.z - (start.z + dz * factor));
}

function pointInPolygon(point: Point2D, ring: Point2D[]): boolean {
  let inside = false;
  for (
    let index = 0, previous = ring.length - 1;
    index < ring.length;
    previous = index, index += 1
  ) {
    const currentPoint = ring[index]!;
    const previousPoint = ring[previous]!;
    const crosses =
      currentPoint.z > point.z !== previousPoint.z > point.z &&
      point.x <
        ((previousPoint.x - currentPoint.x) * (point.z - currentPoint.z)) /
          (previousPoint.z - currentPoint.z || 1e-9) +
          currentPoint.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function distanceToFootprint(point: Point2D, footprint: BuildingFootprint): number {
  if (pointInPolygon(point, footprint.points)) return 0;
  let distance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < footprint.points.length; index += 1) {
    const start = footprint.points[index]!;
    const end = footprint.points[(index + 1) % footprint.points.length]!;
    distance = Math.min(distance, distanceToSegment(point, start, end));
  }
  return distance;
}

function distanceToRoad(point: Point2D, road: WorldRoad): number {
  let distance = Number.POSITIVE_INFINITY;
  for (let index = 1; index < road.points.length; index += 1) {
    const start = road.points[index - 1]!;
    const end = road.points[index]!;
    distance = Math.min(distance, distanceToSegment(point, start, end));
  }
  return distance;
}

function sampleRoad(road: WorldRoad, targetDistance: number) {
  let traversed = 0;
  for (let index = 1; index < road.points.length; index += 1) {
    const start = road.points[index - 1]!;
    const end = road.points[index]!;
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const length = Math.hypot(dx, dz);
    if (traversed + length >= targetDistance) {
      const factor = length > 0 ? (targetDistance - traversed) / length : 0;
      return {
        point: { x: start.x + dx * factor, z: start.z + dz * factor },
        direction: { x: dx / (length || 1), z: dz / (length || 1) },
      };
    }
    traversed += length;
  }
  return null;
}

function polylineLength(points: Point2D[]): number {
  return points.slice(1).reduce((total, point, index) => {
    const previous = points[index]!;
    return total + Math.hypot(point.x - previous.x, point.z - previous.z);
  }, 0);
}

function mapRoads(collection: MapFeatureCollection, origin: GeographicCoordinate): WorldRoad[] {
  return collection.features.flatMap((feature) => {
    if (feature.properties.layer !== "roads" || feature.geometry.type !== "LineString") return [];
    const roadClass = feature.properties.tags.highway;
    if (!roadClass) return [];
    const points = feature.geometry.coordinates.map(([longitude, latitude]) => {
      const position = latLonToWorld({ latitude, longitude }, origin);
      return { x: position.x, z: position.z };
    });
    return [{ id: feature.id, roadClass, points, width: roadWidth(roadClass) }];
  });
}

function roadWidth(roadClass: string): number {
  const widths = defaultMapGeometryConfig.roadWidthsMeters;
  return widths[roadClass as keyof typeof widths] ?? widths.default;
}

function mapBuildingFootprints(
  collection: MapFeatureCollection,
  origin: GeographicCoordinate,
): BuildingFootprint[] {
  return collection.features.flatMap((feature) => {
    if (feature.properties.layer !== "buildings" || feature.geometry.type !== "Polygon") return [];
    const outerRing = feature.geometry.coordinates[0];
    if (!outerRing || outerRing.length < 4) return [];
    const points = outerRing.slice(0, -1).map(([longitude, latitude]) => {
      const position = latLonToWorld({ latitude, longitude }, origin);
      return { x: position.x, z: position.z };
    });
    return [{ points }];
  });
}

function isClear(
  point: Point2D,
  sourceRoadId: string,
  roads: WorldRoad[],
  buildings: BuildingFootprint[],
  buildingClearance: number,
  reservedPosition: Point2D | undefined,
): boolean {
  if (
    reservedPosition &&
    Math.hypot(point.x - reservedPosition.x, point.z - reservedPosition.z) < 5
  ) {
    return false;
  }
  if (buildings.some((building) => distanceToFootprint(point, building) < buildingClearance))
    return false;
  return roads.every((road) => {
    if (road.id === sourceRoadId) return true;
    return distanceToRoad(point, road) >= road.width / 2 + 0.9;
  });
}

function makePlacements(
  road: WorldRoad,
  roads: WorldRoad[],
  buildings: BuildingFootprint[],
  spacing: number,
  clearance: number,
  maxPlacements: number,
  reservedPosition?: Point2D,
): UrbanPlacement[] {
  const length = polylineLength(road.points);
  if (length < spacing * 0.4) return [];
  const phase = (hashNumber(road.id) % 1000) / 1000;
  const start = Math.min(spacing * (0.24 + phase * 0.36), Math.max(0.1, length * 0.45));
  const placements: UrbanPlacement[] = [];
  const across = { x: 0, z: 0 };

  for (let distance = start, index = 0; distance < length; distance += spacing, index += 1) {
    const sample = sampleRoad(road, distance);
    if (!sample) continue;
    const side = (hashNumber(`${road.id}:${index}`) & 1) === 0 ? 1 : -1;
    const normal = { x: -sample.direction.z * side, z: sample.direction.x * side };
    across.x = sample.point.x + normal.x * (road.width / 2 + clearance);
    across.z = sample.point.z + normal.z * (road.width / 2 + clearance);
    if (!isClear(across, road.id, roads, buildings, clearance, reservedPosition)) continue;
    placements.push({
      x: across.x,
      z: across.z,
      yaw: Math.atan2(-sample.direction.z, sample.direction.x),
      roadId: road.id,
      distanceAlongRoad: distance,
      variant: hashNumber(`${road.id}:variant:${index}`) % 4,
    });
    if (placements.length >= maxPlacements) break;
  }
  return placements;
}

function minimumSpacing(
  items: UrbanPlacement[],
  candidate: UrbanPlacement,
  spacing: number,
): boolean {
  return items.every((item) => Math.hypot(item.x - candidate.x, item.z - candidate.z) >= spacing);
}

export function createUrbanEnvironmentPlacements(
  collection: MapFeatureCollection,
  origin: GeographicCoordinate,
  reservedPosition?: Point2D,
): UrbanEnvironmentPlacements {
  const roads = mapRoads(collection, origin);
  const buildings = mapBuildingFootprints(collection, origin);
  const config = defaultTownEnvironmentConfig;
  const trees: UrbanPlacement[] = [];
  const streetLights: UrbanPlacement[] = [];
  const utilityPoles: UrbanPlacement[] = [];
  const treeRoadClasses = new Set(["primary", "secondary", "tertiary", "residential"]);
  const poleRoadClasses = new Set(["residential", "tertiary", "unclassified"]);

  for (const road of roads) {
    if (treeRoadClasses.has(road.roadClass) && trees.length < config.vegetation.maxTrees) {
      const chances = (hashNumber(`${road.id}:tree-density`) % 1000) / 1000;
      if (chances < config.vegetation.density) {
        const candidates = makePlacements(
          road,
          roads,
          buildings,
          config.vegetation.roadsideSpacingMeters,
          config.vegetation.minimumBuildingClearanceMeters,
          config.vegetation.maxTrees - trees.length,
          reservedPosition,
        );
        for (const candidate of candidates) {
          if (minimumSpacing(trees, candidate, config.vegetation.roadsideSpacingMeters * 0.65)) {
            trees.push(candidate);
          }
        }
      }
    }

    const lightSpacing =
      road.roadClass === "primary"
        ? config.props.primaryLightSpacingMeters
        : road.roadClass === "secondary"
          ? config.props.secondaryLightSpacingMeters
          : road.roadClass === "tertiary"
            ? config.props.tertiaryLightSpacingMeters
            : road.roadClass === "residential"
              ? config.props.residentialLightSpacingMeters
              : Number.POSITIVE_INFINITY;
    if (Number.isFinite(lightSpacing) && streetLights.length < config.props.maxStreetLights) {
      streetLights.push(
        ...makePlacements(
          road,
          roads,
          buildings,
          lightSpacing,
          config.props.placementClearanceMeters,
          config.props.maxStreetLights - streetLights.length,
          reservedPosition,
        ).filter((candidate) => minimumSpacing(streetLights, candidate, 12)),
      );
    }

    if (poleRoadClasses.has(road.roadClass) && utilityPoles.length < config.props.maxUtilityPoles) {
      utilityPoles.push(
        ...makePlacements(
          road,
          roads,
          buildings,
          config.props.utilityPoleSpacingMeters,
          config.props.placementClearanceMeters,
          config.props.maxUtilityPoles - utilityPoles.length,
          reservedPosition,
        ).filter((candidate) => minimumSpacing(utilityPoles, candidate, 10)),
      );
    }
  }

  return { trees, streetLights, utilityPoles };
}
