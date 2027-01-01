import { useMemo } from "react";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as THREE from "three";
import type {
  GeographicCoordinate,
  MapFeatureCollection,
} from "@virtual-bilimora/shared-types";
import { createPolygonSurfaceGeometry } from "../map/PolygonGeometry";
import { createRibbonGeometry, mapLineToWorld } from "../roads/RoadSegment";

interface WaterBodiesProps {
  features: MapFeatureCollection;
  origin: GeographicCoordinate;
  debug: boolean;
}

function waterwayWidth(feature: MapFeatureCollection["features"][number]): number {
  const wayType = feature.properties.tags.waterway;
  if (wayType === "river" || wayType === "canal") return 8;
  if (wayType === "stream") return 3;
  return 2;
}

export function createWaterGeometry(
  features: MapFeatureCollection,
  origin: GeographicCoordinate,
): THREE.BufferGeometry | null {
  const geometries: THREE.BufferGeometry[] = [];
  for (const feature of features.features) {
    if (feature.properties.layer !== "waterBodies") continue;
    if (feature.geometry.type === "Polygon") {
      const surface = createPolygonSurfaceGeometry(feature.geometry.coordinates, origin, 0.02);
      if (surface) geometries.push(surface);
    } else if (feature.geometry.type === "LineString") {
      geometries.push(
        createRibbonGeometry([
          {
            points: mapLineToWorld(feature.geometry.coordinates, origin),
            width: waterwayWidth(feature),
            height: 0.02,
          },
        ]),
      );
    }
  }

  if (geometries.length === 0) return null;
  for (const geometry of geometries) geometry.deleteAttribute("uv");
  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();
  if (!merged) throw new Error("Mapped water features could not be merged.");
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

export function WaterBodies({ features, origin, debug }: WaterBodiesProps) {
  const geometry = useMemo(
    () => createWaterGeometry(features, origin),
    [features, origin],
  );

  if (!geometry) return null;
  return (
    <mesh geometry={geometry} receiveShadow userData={{ mapLayer: "waterBodies" }}>
      <meshStandardMaterial
        color={debug ? "#4ccfe4" : "#557f91"}
        roughness={0.28}
        metalness={0.08}
      />
    </mesh>
  );
}
