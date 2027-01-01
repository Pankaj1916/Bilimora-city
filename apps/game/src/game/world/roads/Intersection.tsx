import type * as THREE from "three";
import { RoadSurface } from "./RoadSurface";

interface IntersectionProps {
  geometry: THREE.BufferGeometry;
}

export function Intersection({ geometry }: IntersectionProps) {
  return <RoadSurface geometry={geometry} color="#424549" roughness={0.94} />;
}
