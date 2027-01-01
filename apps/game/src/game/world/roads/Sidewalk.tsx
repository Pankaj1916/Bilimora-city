import type * as THREE from "three";
import { RoadSurface } from "./RoadSurface";

interface SidewalkProps {
  geometry: THREE.BufferGeometry | null;
}

export function Sidewalk({ geometry }: SidewalkProps) {
  if (!geometry || geometry.getAttribute("position").count === 0) return null;
  return <RoadSurface geometry={geometry} color="#9b9b8d" roughness={0.86} />;
}
