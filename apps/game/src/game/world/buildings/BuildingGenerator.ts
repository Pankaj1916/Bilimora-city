import {
  defaultBilimoraMapConfig,
  defaultMapGeometryConfig,
  defaultTownEnvironmentConfig,
} from "@virtual-bilimora/game-config";
import type {
  GeographicCoordinate,
  MapFeature,
  MapFeatureCollection,
  MapPosition,
} from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";

export type BuildingHeightSource = "osm" | "estimated-from-levels" | "estimated-by-type";
export type BuildingFloorSource = "osm" | "estimated";
export type BuildingVisualType =
  | "residential"
  | "apartment"
  | "commercial"
  | "office"
  | "restaurant"
  | "warehouse"
  | "institutional"
  | "public";

export interface BuildingVolume {
  featureId: string;
  footprint: MapPosition[][];
  category: string;
  visualType: BuildingVisualType;
  visualTypeSource: "osm" | "estimated";
  seed: number;
  frontEdgeIndex: number;
  storefrontLabel: string | null;
  storefrontLabelSource: "osm-name" | "osm-category" | "estimated" | null;
  name: string | null;
  heightMeters: number;
  heightSource: BuildingHeightSource;
  floors: number;
  floorSource: BuildingFloorSource;
}

export interface RoadFrontage {
  distanceMeters: number;
  sideIndex: number;
}

function stableHash(value: string): number {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function visualTypeFromTags(tags: Record<string, string>): BuildingVisualType | null {
  const building = tags.building?.toLowerCase();
  const amenity = tags.amenity?.toLowerCase();
  const shop = tags.shop?.toLowerCase();
  if (["apartments", "apartment", "dormitory"].includes(building ?? "")) return "apartment";
  if (
    ["house", "residential", "terrace", "detached", "semidetached_house"].includes(building ?? "")
  )
    return "residential";
  if (["industrial", "warehouse", "storage_tank"].includes(building ?? "")) return "warehouse";
  if (["office"].includes(building ?? "") || tags.office) return "office";
  if (["school", "college", "university"].includes(building ?? "") || amenity === "school")
    return "institutional";
  if (["hospital", "civic", "public"].includes(building ?? "") || amenity === "hospital")
    return "public";
  if (amenity === "restaurant" || amenity === "cafe") return "restaurant";
  if (shop && shop !== "no") return "commercial";
  if (["commercial", "retail", "kiosk"].includes(building ?? "")) return "commercial";
  return null;
}

function distanceToSegment(
  point: { x: number; z: number },
  a: { x: number; z: number },
  b: { x: number; z: number },
) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  const factor =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSquared));
  const nearestX = a.x + factor * dx;
  const nearestZ = a.z + factor * dz;
  return {
    distance: Math.hypot(point.x - nearestX, point.z - nearestZ),
    x: nearestX,
    z: nearestZ,
  };
}

export function findRoadFrontage(
  feature: MapFeature,
  collection: MapFeatureCollection,
  origin: GeographicCoordinate,
): RoadFrontage {
  if (feature.geometry.type !== "Polygon" || !feature.geometry.coordinates[0]) {
    return { distanceMeters: Number.POSITIVE_INFINITY, sideIndex: 0 };
  }
  const ring = feature.geometry.coordinates[0].slice(0, -1);
  if (ring.length < 3) return { distanceMeters: Number.POSITIVE_INFINITY, sideIndex: 0 };
  const footprint = ring.map(([longitude, latitude]) =>
    latLonToWorld({ latitude, longitude }, origin),
  );
  const center = footprint.reduce(
    (sum, point) => ({
      x: sum.x + point.x / footprint.length,
      z: sum.z + point.z / footprint.length,
    }),
    { x: 0, z: 0 },
  );

  let nearest = { distance: Number.POSITIVE_INFINITY, x: center.x, z: center.z };
  for (const road of collection.features) {
    if (road.properties.layer !== "roads" || road.geometry.type !== "LineString") continue;
    for (let index = 1; index < road.geometry.coordinates.length; index += 1) {
      const start = road.geometry.coordinates[index - 1];
      const end = road.geometry.coordinates[index];
      if (!start || !end) continue;
      const a = latLonToWorld({ latitude: start[1], longitude: start[0] }, origin);
      const b = latLonToWorld({ latitude: end[1], longitude: end[0] }, origin);
      const distance = distanceToSegment(center, a, b);
      if (distance.distance < nearest.distance) nearest = distance;
    }
  }

  const roadDirection = { x: nearest.x - center.x, z: nearest.z - center.z };
  let frontEdgeIndex = 0;
  let bestFacing = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < footprint.length; index += 1) {
    const current = footprint[index]!;
    const next = footprint[(index + 1) % footprint.length]!;
    const middle = { x: (current.x + next.x) / 2, z: (current.z + next.z) / 2 };
    const edgeVector = { x: next.x - current.x, z: next.z - current.z };
    const edgeLength = Math.hypot(edgeVector.x, edgeVector.z) || 1;
    const outward = { x: -edgeVector.z / edgeLength, z: edgeVector.x / edgeLength };
    const centerToSide = { x: middle.x - center.x, z: middle.z - center.z };
    const directionSign = Math.sign(outward.x * centerToSide.x + outward.z * centerToSide.z) || 1;
    const facing =
      (outward.x * directionSign * roadDirection.x + outward.z * directionSign * roadDirection.z) /
      (Math.hypot(roadDirection.x, roadDirection.z) || 1);
    if (facing > bestFacing) {
      bestFacing = facing;
      frontEdgeIndex = index;
    }
  }

  return { distanceMeters: nearest.distance, sideIndex: frontEdgeIndex };
}

function parseNumber(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d+(?:\.\d+)?)\s*(m|ft|feet)?$/i);
  if (!match?.[1]) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return match[2]?.toLowerCase().startsWith("ft") ? amount * 0.3048 : amount;
}

function polygonArea(ring: MapPosition[]): number {
  let area = 0;
  for (let index = 0; index < ring.length - 1; index += 1) {
    const current = ring[index];
    const next = ring[index + 1];
    if (!current || !next) continue;
    area += current[0] * next[1] - next[0] * current[1];
  }
  return Math.abs(area / 2);
}

function validFootprint(feature: MapFeature): feature is MapFeature & {
  geometry: { type: "Polygon"; coordinates: MapPosition[][] };
} {
  if (feature.geometry.type !== "Polygon" || !feature.geometry.coordinates[0]) return false;
  const outer = feature.geometry.coordinates[0];
  return (
    outer.length >= 4 &&
    outer[0]?.[0] === outer.at(-1)?.[0] &&
    outer[0]?.[1] === outer.at(-1)?.[1] &&
    new Set(outer.slice(0, -1).map(([longitude, latitude]) => `${longitude},${latitude}`)).size >=
      3 &&
    polygonArea(outer) > 1e-10
  );
}

function estimateHeight(category: string): number {
  const estimates = defaultMapGeometryConfig.estimatedBuildingHeightMetersByType;
  return estimates[category as keyof typeof estimates] ?? estimates.default;
}

export function generateBuildingVolumes(
  collection: MapFeatureCollection,
  origin: GeographicCoordinate = defaultBilimoraMapConfig.origin,
): BuildingVolume[] {
  const volumes: BuildingVolume[] = [];

  for (const feature of collection.features) {
    if (feature.properties.layer !== "buildings" || !validFootprint(feature)) continue;
    const tags = feature.properties.tags;
    const category = tags.building ?? "default";
    const frontage = findRoadFrontage(feature, collection, origin);
    const sourceVisualType = visualTypeFromTags(tags);
    const seed = stableHash(feature.id);
    const hasVerifiedShopCategory =
      Boolean(tags.shop) || ["restaurant", "cafe"].includes(tags.amenity ?? "");
    const estimatedCommercial =
      sourceVisualType === null &&
      frontage.distanceMeters <= defaultTownEnvironmentConfig.building.commercialFrontageMeters &&
      seed / 0x100000000 < defaultTownEnvironmentConfig.building.commercialEstimateChance;
    const visualType = sourceVisualType ?? (estimatedCommercial ? "commercial" : "residential");
    const hasStorefront = visualType === "commercial" || visualType === "restaurant";
    const sourceHeight = parseNumber(tags.height);
    const sourceFloors = parseNumber(tags["building:levels"]);
    const heightMeters =
      sourceHeight ??
      (sourceFloors
        ? sourceFloors * defaultMapGeometryConfig.assumedFloorHeightMeters
        : estimateHeight(category));
    const floors =
      sourceFloors ??
      Math.max(1, Math.round(heightMeters / defaultMapGeometryConfig.assumedFloorHeightMeters));

    volumes.push({
      featureId: feature.id,
      footprint: feature.geometry.coordinates,
      category,
      visualType,
      visualTypeSource: sourceVisualType ? "osm" : "estimated",
      seed,
      frontEdgeIndex: frontage.sideIndex,
      storefrontLabel: hasStorefront
        ? hasVerifiedShopCategory
          ? (tags.name ??
            tags.shop?.replaceAll("_", " ").toUpperCase() ??
            tags.amenity?.toUpperCase() ??
            "RETAIL")
          : sourceVisualType === "restaurant"
            ? "RESTAURANT"
            : estimatedCommercial
              ? "LOCAL RETAIL"
              : "COMMERCIAL"
        : null,
      storefrontLabelSource: hasStorefront
        ? tags.name && hasVerifiedShopCategory
          ? "osm-name"
          : hasVerifiedShopCategory
            ? "osm-category"
            : "estimated"
        : null,
      name: tags.name ?? null,
      heightMeters,
      heightSource: sourceHeight
        ? "osm"
        : sourceFloors
          ? "estimated-from-levels"
          : "estimated-by-type",
      floors,
      floorSource: sourceFloors ? "osm" : "estimated",
    });
  }

  return volumes;
}

export function groupBuildingVolumes(
  volumes: BuildingVolume[],
  groupBy: (volume: BuildingVolume) => string = (volume) => volume.category,
): Map<string, BuildingVolume[]> {
  const groups = new Map<string, BuildingVolume[]>();
  for (const volume of volumes) {
    const key = groupBy(volume);
    const current = groups.get(key) ?? [];
    current.push(volume);
    groups.set(key, current);
  }
  return groups;
}
