import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { UrbanPlacement } from "../props/UrbanPlacements";

const trunkGeometry = new THREE.CylinderGeometry(0.1, 0.16, 1, 7);
const canopyGeometry = new THREE.SphereGeometry(1, 9, 7);
const placeholderMaterial = new THREE.MeshStandardMaterial();
const leafColors = ["#547346", "#698052", "#788958", "#5b7c5b"];

function TreeInstances({ placements, canopy }: { placements: UrbanPlacement[]; canopy: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geometry = canopy ? canopyGeometry : trunkGeometry;

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.count = placements.length;
    const dummy = new THREE.Object3D();
    placements.forEach((tree, index) => {
      const scale = 0.78 + (tree.variant % 4) * 0.13;
      dummy.position.set(tree.x, canopy ? 3.25 * scale : 1.4 * scale, tree.z);
      dummy.rotation.set(0, tree.yaw, 0);
      dummy.scale.set(
        canopy ? 1.35 * scale : 0.85 * scale,
        canopy ? 1.15 * scale : 2.8 * scale,
        canopy ? 1.25 * scale : 0.85 * scale,
      );
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(
        index,
        new THREE.Color(canopy ? leafColors[tree.variant % leafColors.length]! : "#6f5035"),
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [canopy, placements]);

  if (placements.length === 0) return null;
  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, placeholderMaterial, placements.length]}
      castShadow
      receiveShadow
      frustumCulled
    >
      <meshStandardMaterial
        color="#ffffff"
        vertexColors
        roughness={canopy ? 0.94 : 0.88}
        metalness={0}
      />
    </instancedMesh>
  );
}

export function VegetationSystem({ placements }: { placements: UrbanPlacement[] }) {
  return (
    <group name="estimated-roadside-vegetation">
      <TreeInstances placements={placements} canopy={false} />
      <TreeInstances placements={placements} canopy />
    </group>
  );
}
