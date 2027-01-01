import type * as THREE from "three";

interface RoadSurfaceProps {
  geometry: THREE.BufferGeometry | null;
  color: string;
  roughness?: number;
}

export function RoadSurface({ geometry, color, roughness = 0.92 }: RoadSurfaceProps) {
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} receiveShadow userData={{ mapLayer: "roads" }}>
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}
