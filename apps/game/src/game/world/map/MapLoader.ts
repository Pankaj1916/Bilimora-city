import { defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import type {
  GameCoordinate,
  GeographicCoordinate,
  MapFeatureCollection,
  WorldMapFeatureCounts,
} from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";
import { mapFeatureCollectionSchema } from "@virtual-bilimora/validation";

let cachedMap: MapFeatureCollection | null = null;

export interface MapLoadOptions {
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
}

export async function loadBilimoraMap({
  signal,
  onProgress,
}: MapLoadOptions = {}): Promise<MapFeatureCollection> {
  if (cachedMap) {
    onProgress?.(1);
    return cachedMap;
  }

  const response = await fetch(defaultBilimoraMapConfig.assetUrl, { signal });
  if (!response.ok) {
    throw new Error(
      `Map data request failed (${response.status} ${response.statusText || "unknown error"}).`,
    );
  }

  let jsonText: string;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    const totalBytes = Number(response.headers.get("content-length")) || 0;
    let receivedBytes = 0;
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      chunks.push(value);
      receivedBytes += value.byteLength;
      if (totalBytes > 0) onProgress?.(Math.min(receivedBytes / totalBytes, 0.99));
    }

    jsonText = chunks.map((chunk) => decoder.decode(chunk, { stream: true })).join("");
    jsonText += decoder.decode();
  } else {
    jsonText = await response.text();
  }

  const parsed: unknown = JSON.parse(jsonText);
  cachedMap = mapFeatureCollectionSchema.parse(parsed);
  onProgress?.(1);
  return cachedMap;
}

export function countMapFeatures(collection: MapFeatureCollection): WorldMapFeatureCounts {
  const counts: WorldMapFeatureCounts = {
    roads: 0,
    railways: 0,
    buildings: 0,
    greenAreas: 0,
    waterBodies: 0,
    landmarks: 0,
  };
  for (const feature of collection.features) counts[feature.properties.layer] += 1;
  return counts;
}

const nonDrivableRoads = new Set([
  "bridleway",
  "corridor",
  "cycleway",
  "footway",
  "path",
  "pedestrian",
  "steps",
  "track",
]);

export function findInitialSpawnPoint(
  collection: MapFeatureCollection,
  anchor: GeographicCoordinate,
  origin: GeographicCoordinate,
): GameCoordinate {
  const anchorWorld = latLonToWorld(anchor, origin);
  let bestDistanceSquared = Number.POSITIVE_INFINITY;
  let spawn: GameCoordinate | null = null;

  for (const feature of collection.features) {
    const highway = feature.properties.tags.highway;
    if (
      feature.properties.layer !== "roads" ||
      !highway ||
      nonDrivableRoads.has(highway) ||
      feature.geometry.type !== "LineString"
    ) {
      continue;
    }

    const worldPositions = feature.geometry.coordinates.map(([longitude, latitude]) =>
      latLonToWorld({ latitude, longitude }, origin),
    );
    for (let index = 1; index < worldPositions.length; index += 1) {
      const start = worldPositions[index - 1];
      const end = worldPositions[index];
      if (!start || !end) continue;
      const deltaX = end.x - start.x;
      const deltaZ = end.z - start.z;
      const lengthSquared = deltaX * deltaX + deltaZ * deltaZ;
      const amount =
        lengthSquared === 0
          ? 0
          : Math.max(
              0,
              Math.min(
                1,
                ((anchorWorld.x - start.x) * deltaX + (anchorWorld.z - start.z) * deltaZ) /
                  lengthSquared,
              ),
            );
      const x = start.x + amount * deltaX;
      const z = start.z + amount * deltaZ;
      const distanceSquared = (x - anchorWorld.x) ** 2 + (z - anchorWorld.z) ** 2;
      if (distanceSquared < bestDistanceSquared) {
        bestDistanceSquared = distanceSquared;
        spawn = { x, y: 1.05, z };
      }
    }
  }

  if (!spawn) {
    throw new Error("No mapped drivable road was found near the configured Bilimora spawn anchor.");
  }
  return spawn;
}
