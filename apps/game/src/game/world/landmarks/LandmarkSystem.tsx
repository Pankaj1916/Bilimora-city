import { useMemo } from "react";
import { Html } from "@react-three/drei";
import type {
  GeographicCoordinate,
  MapFeature,
  MapFeatureCollection,
} from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";
import { landmarkPresentation } from "./LandmarkRegistry";

interface LandmarkSystemProps {
  features: MapFeatureCollection;
  origin: GeographicCoordinate;
  debug: boolean;
}

interface NamedLandmark {
  name: string;
  category: string;
  label: string;
  position: { x: number; z: number };
}

function featureAnchor(feature: MapFeature): { latitude: number; longitude: number } | null {
  if (feature.geometry.type === "Point") {
    return {
      longitude: feature.geometry.coordinates[0],
      latitude: feature.geometry.coordinates[1],
    };
  }

  const ring =
    feature.geometry.type === "Polygon"
      ? feature.geometry.coordinates[0]
      : feature.geometry.coordinates;
  if (!ring || ring.length === 0) return null;
  const points = ring.slice(0, -1);
  if (points.length === 0) return null;

  return {
    longitude: points.reduce((sum, point) => sum + point[0], 0) / points.length,
    latitude: points.reduce((sum, point) => sum + point[1], 0) / points.length,
  };
}

export function LandmarkSystem({ features, origin, debug }: LandmarkSystemProps) {
  const landmarks = useMemo(() => {
    const found = new Map<string, NamedLandmark>();

    for (const feature of features.features) {
      const name =
        feature.properties.tags["name:gu"] ??
        feature.properties.tags.name ??
        feature.properties.tags["name:en"] ??
        feature.properties.tags["name:hi"];
      const presentation = landmarkPresentation(feature.properties.tags);
      if (!name || (!debug && !presentation)) continue;
      const anchor = featureAnchor(feature);
      if (!anchor || found.has(name)) continue;
      const point = latLonToWorld(anchor, origin);
      found.set(name, {
        name,
        category: presentation?.category ?? feature.properties.layer,
        label: presentation?.label ?? feature.properties.tags.amenity ?? "Mapped feature",
        position: point,
      });
    }

    return [...found.values()].slice(0, debug ? 36 : 16);
  }, [debug, features, origin]);

  return (
    <>
      {landmarks.map((landmark) => (
        <Html
          key={`${landmark.name}:${landmark.category}`}
          center
          distanceFactor={18}
          position={[landmark.position.x, 3.2, landmark.position.z]}
          style={{ pointerEvents: "none", whiteSpace: "nowrap" }}
        >
          <span className="map-landmark-label" data-category={landmark.category}>
            {landmark.name}
            <small>
              {landmark.label}
              {debug ? ` · ${landmark.category} · OSM` : ""}
            </small>
          </span>
        </Html>
      ))}
    </>
  );
}
