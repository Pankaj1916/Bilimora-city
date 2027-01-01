import { useMemo } from "react";
import type { GeographicCoordinate, MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { Intersection } from "./Intersection";
import { generateRoadNetworkData } from "./RoadGenerator";
import { RoadSurface } from "./RoadSurface";
import { createIntersectionGeometry } from "./RoadSegment";
import { Sidewalk } from "./Sidewalk";

const roadColors: Record<string, string> = {
  primary: "#414448",
  secondary: "#44474a",
  tertiary: "#484a4c",
  residential: "#4b4d4e",
  service: "#555655",
  unclassified: "#4b4d4e",
  living_street: "#545654",
  pedestrian: "#79796f",
  footway: "#858276",
  path: "#7b796b",
  steps: "#858276",
  track: "#747268",
};

interface RoadNetworkProps {
  features: MapFeatureCollection;
  origin: GeographicCoordinate;
  debug: boolean;
}

export function RoadNetwork({ features, origin, debug }: RoadNetworkProps) {
  const network = useMemo(() => generateRoadNetworkData(features, origin), [features, origin]);
  const intersectionGeometry = useMemo(
    () =>
      network.intersections.length > 0 ? createIntersectionGeometry(network.intersections) : null,
    [network.intersections],
  );

  return (
    <group>
      {network.roadBatches.map(({ roadClass, geometry }) => (
        <RoadSurface
          key={roadClass}
          geometry={geometry}
          color={debug ? "#e86c37" : (roadColors[roadClass] ?? "#4b4d4e")}
        />
      ))}
      {intersectionGeometry ? <Intersection geometry={intersectionGeometry} /> : null}
      <Sidewalk geometry={network.sidewalkGeometry} />
      <RoadSurface geometry={network.curbGeometry} color="#b3ad9c" roughness={0.92} />
      <RoadSurface geometry={network.markingGeometry} color="#eadfb8" roughness={0.68} />
    </group>
  );
}
