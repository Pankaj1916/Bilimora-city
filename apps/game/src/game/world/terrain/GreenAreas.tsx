import { useMemo } from "react";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { GeographicCoordinate, MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { createPolygonSurfaceGeometry } from "../map/PolygonGeometry";

interface GreenAreasProps {
  features: MapFeatureCollection;
  origin: GeographicCoordinate;
  debug: boolean;
}

export function GreenAreas({ features, origin, debug }: GreenAreasProps) {
  const geometry = useMemo(() => {
    const areas = features.features
      .filter(
        (feature) =>
          feature.properties.layer === "greenAreas" && feature.geometry.type === "Polygon",
      )
      .flatMap((feature) => {
        if (feature.geometry.type !== "Polygon") return [];
        const surface = createPolygonSurfaceGeometry(feature.geometry.coordinates, origin, 0.008);
        return surface ? [surface] : [];
      });
    if (areas.length === 0) return null;
    const merged = mergeGeometries(areas, false);
    for (const area of areas) area.dispose();
    if (!merged) throw new Error("Mapped green areas could not be merged.");
    merged.computeVertexNormals();
    merged.computeBoundingSphere();
    return merged;
  }, [features, origin]);

  if (!geometry) return null;
  return (
    <mesh geometry={geometry} receiveShadow userData={{ mapLayer: "greenAreas" }}>
      <meshStandardMaterial color={debug ? "#7adb78" : "#61795a"} roughness={0.98} metalness={0} />
    </mesh>
  );
}
