import type * as THREE from "three";

interface BuildingMeshProps {
  category: string;
  geometry: THREE.BufferGeometry;
  debug: boolean;
}

export function BuildingMesh({ category, geometry, debug }: BuildingMeshProps) {
  return (
    <mesh
      geometry={geometry}
      castShadow
      receiveShadow
      frustumCulled
      userData={{ cameraCollision: true, mapLayer: "buildings", buildingType: category }}
    >
      <meshStandardMaterial
        color={debug ? "#e8a34b" : "#ffffff"}
        vertexColors={!debug}
        roughness={0.86}
        metalness={0.02}
      />
    </mesh>
  );
}
