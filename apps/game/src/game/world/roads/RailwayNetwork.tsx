import { useMemo } from "react";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { GeographicCoordinate, MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { createPolygonSurfaceGeometry } from "../map/PolygonGeometry";
import { generateRailwayPaths } from "./RoadGenerator";

interface RailwayNetworkProps {
  features: MapFeatureCollection;
  origin: GeographicCoordinate;
  debug: boolean;
}

export function RailwayNetwork({ features, origin, debug }: RailwayNetworkProps) {
  const trackGeometry = useMemo(() => generateRailwayPaths(features, origin), [features, origin]);
  const platformGeometry = useMemo(() => {
    const platforms = features.features
      .filter(
        (feature) =>
          feature.properties.layer === "railways" &&
          feature.properties.tags.railway === "platform" &&
          feature.geometry.type === "Polygon",
      )
      .flatMap((feature) => {
        if (feature.geometry.type !== "Polygon") return [];
        const geometry = createPolygonSurfaceGeometry(feature.geometry.coordinates, origin, 0.028);
        return geometry ? [geometry] : [];
      });
    if (platforms.length === 0) return null;
    const geometry = mergeGeometries(platforms, false);
    for (const platform of platforms) platform.dispose();
    if (!geometry) throw new Error("Mapped railway platforms could not be merged.");
    return geometry;
  }, [features, origin]);

  return (
    <group>
      {trackGeometry ? (
        <>
          <mesh geometry={trackGeometry.ballast} receiveShadow userData={{ mapLayer: "railways" }}>
            <meshStandardMaterial color={debug ? "#ed944f" : "#6b665b"} roughness={0.96} />
          </mesh>
          <mesh geometry={trackGeometry.rails} castShadow userData={{ mapLayer: "railways" }}>
            <meshStandardMaterial
              color={debug ? "#fff08b" : "#848b8c"}
              roughness={0.3}
              metalness={0.72}
            />
          </mesh>
        </>
      ) : null}
      {platformGeometry ? (
        <mesh geometry={platformGeometry} receiveShadow userData={{ mapLayer: "railways" }}>
          <meshStandardMaterial color={debug ? "#ffd267" : "#88877d"} roughness={0.84} />
        </mesh>
      ) : null}
    </group>
  );
}
