import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { defaultEnvironmentConfiguration } from "@virtual-bilimora/game-config";
import type { WorldCoordinateBounds } from "@virtual-bilimora/shared-types";

interface TerrainProps {
  bounds: WorldCoordinateBounds;
}

export function Terrain({ bounds }: TerrainProps) {
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerZ = (bounds.minZ + bounds.maxZ) / 2;
  const wallThickness = 2;
  const wallHeight = 5;

  return (
    <RigidBody type="fixed" colliders={false} friction={1} restitution={0}>
      <CuboidCollider
        args={[width / 2, 0.2, depth / 2]}
        position={[centerX, -0.2, centerZ]}
        friction={1}
      />
      <CuboidCollider
        args={[wallThickness / 2, wallHeight / 2, depth / 2]}
        position={[bounds.minX - wallThickness / 2, wallHeight / 2, centerZ]}
      />
      <CuboidCollider
        args={[wallThickness / 2, wallHeight / 2, depth / 2]}
        position={[bounds.maxX + wallThickness / 2, wallHeight / 2, centerZ]}
      />
      <CuboidCollider
        args={[width / 2, wallHeight / 2, wallThickness / 2]}
        position={[centerX, wallHeight / 2, bounds.minZ - wallThickness / 2]}
      />
      <CuboidCollider
        args={[width / 2, wallHeight / 2, wallThickness / 2]}
        position={[centerX, wallHeight / 2, bounds.maxZ + wallThickness / 2]}
      />
      <mesh
        receiveShadow
        rotation={[-Math.PI / 2, 0, 0]}
        position={[centerX, -0.015, centerZ]}
        userData={{ mapLayer: "terrain" }}
      >
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial
          color={defaultEnvironmentConfiguration.groundColor}
          roughness={0.98}
          metalness={0}
        />
      </mesh>
    </RigidBody>
  );
}
