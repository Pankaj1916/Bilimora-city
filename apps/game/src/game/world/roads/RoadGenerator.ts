import { defaultMapGeometryConfig } from "@virtual-bilimora/game-config";
import { defaultTownEnvironmentConfig } from "@virtual-bilimora/game-config";
import * as THREE from "three";
import type {
  GeographicCoordinate,
  MapFeature,
  MapFeatureCollection,
  MapPosition,
} from "@virtual-bilimora/shared-types";
import {
  createRibbonGeometry,
  mapLineToWorld,
  type RibbonPath,
  type WorldPoint,
} from "./RoadSegment";

export interface RoadBatch {
  roadClass: string;
  geometry: THREE.BufferGeometry;
}

export interface RoadIntersection {
  x: number;
  z: number;
  radius: number;
}

export interface RoadNetworkData {
  roadBatches: RoadBatch[];
  intersections: RoadIntersection[];
  sidewalkGeometry: THREE.BufferGeometry | null;
  curbGeometry: THREE.BufferGeometry | null;
  markingGeometry: THREE.BufferGeometry | null;
}

interface SharedVertex {
  point: WorldPoint;
  radius: number;
  featureIds: Set<string>;
}

function lineFeatures(features: MapFeatureCollection, layer: string): MapFeature[] {
  return features.features.filter(
    (feature) => feature.properties.layer === layer && feature.geometry.type === "LineString",
  );
}

function sidewalkSides(value: string | undefined, roadClass: string): number[] {
  if (value === "both" || value === "yes") return [-1, 1];
  if (value === "left") return [1];
  if (value === "right") return [-1];
  if (
    value === undefined &&
    defaultTownEnvironmentConfig.streets.inferredFootpathRoadClasses.includes(
      roadClass as (typeof defaultTownEnvironmentConfig.streets.inferredFootpathRoadClasses)[number],
    )
  ) {
    return [-1, 1];
  }
  return [];
}

function interpolatePath(points: WorldPoint[], targetDistance: number): WorldPoint | null {
  let traversed = 0;
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    if (!start || !end) continue;
    const segmentLength = Math.hypot(end.x - start.x, end.z - start.z);
    if (traversed + segmentLength >= targetDistance) {
      const factor = segmentLength > 0 ? (targetDistance - traversed) / segmentLength : 0;
      return {
        x: start.x + (end.x - start.x) * factor,
        z: start.z + (end.z - start.z) * factor,
      };
    }
    traversed += segmentLength;
  }
  return points.at(-1) ?? null;
}

function roadMarkingPaths(road: MapFeature, origin: GeographicCoordinate): RibbonPath[] {
  if (road.geometry.type !== "LineString") return [];
  const roadClass = road.properties.tags.highway;
  if (
    !defaultTownEnvironmentConfig.streets.markingRoadClasses.includes(
      roadClass as (typeof defaultTownEnvironmentConfig.streets.markingRoadClasses)[number],
    )
  ) {
    return [];
  }
  const points = mapLineToWorld(road.geometry.coordinates, origin);
  const pathLength = points.slice(1).reduce((total, point, index) => {
    const previous = points[index];
    return total + (previous ? Math.hypot(point.x - previous.x, point.z - previous.z) : 0);
  }, 0);
  if (pathLength < 18) return [];

  const paths: RibbonPath[] = [];
  const dash = defaultTownEnvironmentConfig.streets.markingDashMeters;
  const period = dash + defaultTownEnvironmentConfig.streets.markingGapMeters;
  for (let distance = 1; distance < pathLength; distance += period) {
    const start = interpolatePath(points, distance);
    const end = interpolatePath(points, Math.min(pathLength, distance + dash));
    if (!start || !end) continue;
    paths.push({
      points: [start, end],
      width: defaultTownEnvironmentConfig.streets.markingWidthMeters,
      height: 0.042,
    });
  }
  return paths;
}

function addSharedVertices(
  vertices: Map<string, SharedVertex>,
  featureId: string,
  coordinates: MapPosition[],
  positions: WorldPoint[],
  radius: number,
): void {
  const visited = new Set<string>();
  for (let index = 0; index < coordinates.length; index += 1) {
    const coordinate = coordinates[index];
    const point = positions[index];
    if (!coordinate || !point) continue;
    const key = `${coordinate[0].toFixed(7)},${coordinate[1].toFixed(7)}`;
    if (visited.has(key)) continue;
    visited.add(key);
    const shared = vertices.get(key);
    if (shared) {
      shared.featureIds.add(featureId);
      shared.radius = Math.max(shared.radius, radius);
    } else {
      vertices.set(key, { point, radius, featureIds: new Set([featureId]) });
    }
  }
}

function widthForRoad(roadClass: string): number {
  const widths = defaultMapGeometryConfig.roadWidthsMeters;
  return widths[roadClass as keyof typeof widths] ?? widths.default;
}

export function generateRoadNetworkData(
  collection: MapFeatureCollection,
  origin: GeographicCoordinate,
): RoadNetworkData {
  const pathsByClass = new Map<string, RibbonPath[]>();
  const sidewalkPaths: RibbonPath[] = [];
  const curbPaths: RibbonPath[] = [];
  const markingPaths: RibbonPath[] = [];
  const sharedVertices = new Map<string, SharedVertex>();

  for (const feature of lineFeatures(collection, "roads")) {
    if (feature.geometry.type !== "LineString") continue;
    const roadClass = feature.properties.tags.highway;
    if (!roadClass) continue;
    const width = widthForRoad(roadClass);
    const points = mapLineToWorld(feature.geometry.coordinates, origin);
    const paths = pathsByClass.get(roadClass) ?? [];
    paths.push({ points, width });
    pathsByClass.set(roadClass, paths);
    addSharedVertices(sharedVertices, feature.id, feature.geometry.coordinates, points, width / 2);
    markingPaths.push(...roadMarkingPaths(feature, origin));

    for (const side of sidewalkSides(feature.properties.tags.sidewalk, roadClass)) {
      const sidewalkWidth = defaultMapGeometryConfig.sidewalkWidthMeters;
      const sidewalkOffset =
        width / 2 + defaultMapGeometryConfig.sidewalkGapMeters + sidewalkWidth / 2;
      sidewalkPaths.push({
        points,
        width: sidewalkWidth,
        height: 0.026,
        lateralOffset: side * sidewalkOffset,
      });
      curbPaths.push({
        points,
        width: 0.18,
        height: 0.078,
        lateralOffset: side * (width / 2 + defaultMapGeometryConfig.sidewalkGapMeters),
      });
    }
  }

  const roadBatches = [...pathsByClass].map(([roadClass, paths]) => ({
    roadClass,
    geometry: createRibbonGeometry(paths),
  }));
  const intersections = [...sharedVertices.values()]
    .filter((vertex) => vertex.featureIds.size > 1)
    .map(({ point, radius }) => ({ x: point.x, z: point.z, radius }));

  return {
    roadBatches,
    intersections,
    sidewalkGeometry: sidewalkPaths.length > 0 ? createRibbonGeometry(sidewalkPaths) : null,
    curbGeometry: curbPaths.length > 0 ? createRibbonGeometry(curbPaths) : null,
    markingGeometry: markingPaths.length > 0 ? createRibbonGeometry(markingPaths) : null,
  };
}

export function generateRailwayPaths(
  collection: MapFeatureCollection,
  origin: GeographicCoordinate,
): { ballast: THREE.BufferGeometry; rails: THREE.BufferGeometry } | null {
  const ballastPaths: RibbonPath[] = [];
  const railPaths: RibbonPath[] = [];

  for (const feature of lineFeatures(collection, "railways")) {
    if (feature.geometry.type !== "LineString") continue;
    const railway = feature.properties.tags.railway;
    if (!railway || railway === "platform") continue;
    const points = mapLineToWorld(feature.geometry.coordinates, origin);
    const narrowGauge = railway === "narrow_gauge";
    const ballastWidth = narrowGauge
      ? defaultMapGeometryConfig.narrowGaugeBallastWidthMeters
      : defaultMapGeometryConfig.railwayBallastWidthMeters;
    const gaugeTag = Number(feature.properties.tags.gauge);
    const gauge =
      Number.isFinite(gaugeTag) && gaugeTag > 0
        ? gaugeTag / (gaugeTag >= 10 ? 1000 : 1)
        : narrowGauge
          ? defaultMapGeometryConfig.narrowGaugeMeters
          : defaultMapGeometryConfig.railwayGaugeMeters;
    ballastPaths.push({ points, width: ballastWidth, height: 0.025 });
    for (const side of [-1, 1]) {
      railPaths.push({
        points,
        width: 0.12,
        height: 0.065,
        lateralOffset: side * gauge * 0.5,
      });
    }
  }

  if (ballastPaths.length === 0) return null;
  return {
    ballast: createRibbonGeometry(ballastPaths),
    rails: createRibbonGeometry(railPaths),
  };
}
