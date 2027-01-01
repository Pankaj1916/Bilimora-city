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
  const batches = useMemo(() => {
    const groups = new Map<string, ReturnType<typeof createPolygonSurfaceGeometry>[]>();
    for (const feature of features.features) {
      if (feature.properties.layer !== "greenAreas" || feature.geometry.type !== "Polygon")
        continue;
      const tags = feature.properties.tags;
      const kind =
        tags.landuse === "farmland" || tags.landuse === "allotments"
          ? "farmland"
          : tags.landuse === "orchard" ||
              tags.landuse === "vineyard" ||
              tags.landuse === "plant_nursery"
            ? "orchard"
            : tags.landuse === "forest" || tags.natural === "wood"
              ? "woodland"
              : tags.leisure === "park" || tags.leisure === "garden"
                ? "park"
                : "grass";
      const surface = createPolygonSurfaceGeometry(feature.geometry.coordinates, origin, 0.008);
      if (!surface) continue;
      const surfaces = groups.get(kind) ?? [];
      surfaces.push(surface);
      groups.set(kind, surfaces);
    }

    const colors: Record<string, string> = {
      farmland: "#a7a875",
      orchard: "#71885d",
      woodland: "#526b4c",
      park: "#66845c",
      grass: "#82936a",
    };
    return [...groups].flatMap(([kind, areas]) => {
      const geometry = mergeGeometries(
        areas.filter((area) => area !== null),
        false,
      );
      for (const area of areas) area?.dispose();
      if (!geometry) return [];
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      return [{ kind, geometry, color: colors[kind] ?? colors.grass! }];
    });
  }, [features, origin]);

  return batches.map(({ kind, geometry, color }) => (
    <mesh key={kind} geometry={geometry} receiveShadow userData={{ mapLayer: "greenAreas" }}>
      <meshStandardMaterial color={debug ? "#7adb78" : color} roughness={0.98} metalness={0} />
    </mesh>
  ));
}
