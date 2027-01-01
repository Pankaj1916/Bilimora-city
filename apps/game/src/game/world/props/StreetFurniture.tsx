import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { UrbanPlacement } from "./UrbanPlacements";

const poleGeometry = new THREE.CylinderGeometry(0.07, 0.12, 1, 8);
const crossbarGeometry = new THREE.BoxGeometry(1, 1, 1);
const lampHeadGeometry = new THREE.BoxGeometry(1, 1, 1);
const transformerGeometry = new THREE.BoxGeometry(1, 1, 1);
const placeholderMaterial = new THREE.MeshStandardMaterial();

function FixtureInstances({
  placements,
  kind,
}: {
  placements: UrbanPlacement[];
  kind: "lightPole" | "lightArm" | "lamp" | "utilityPole" | "crossbar" | "transformer";
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geometry = {
    lightPole: poleGeometry,
    lightArm: crossbarGeometry,
    lamp: lampHeadGeometry,
    utilityPole: poleGeometry,
    crossbar: crossbarGeometry,
    transformer: transformerGeometry,
  }[kind];

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.count = placements.length;
    const dummy = new THREE.Object3D();
    placements.forEach((placement, index) => {
      const isUtility = kind === "utilityPole" || kind === "crossbar" || kind === "transformer";
      const height = isUtility ? 5.3 : 4.6;
      const lateral = kind === "lightArm" || kind === "lamp" ? 0.35 : 0;
      const across = { x: Math.sin(placement.yaw), z: Math.cos(placement.yaw) };
      dummy.position.set(placement.x + across.x * lateral, 0, placement.z + across.z * lateral);
      dummy.rotation.set(0, placement.yaw, 0);
      if (kind === "lightPole" || kind === "utilityPole") {
        dummy.position.y = height / 2;
        dummy.scale.set(1, height, 1);
      } else if (kind === "lightArm") {
        dummy.position.y = height - 0.15;
        dummy.scale.set(1.05, 0.08, 0.1);
      } else if (kind === "lamp") {
        dummy.position.y = height - 0.25;
        dummy.scale.set(0.42, 0.13, 0.23);
      } else if (kind === "crossbar") {
        dummy.position.y = height - 0.35;
        dummy.scale.set(1.15, 0.12, 0.13);
      } else {
        dummy.position.y = height - 0.95;
        dummy.scale.set(0.56, 0.48, 0.52);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      const color =
        kind === "lightPole" || kind === "lightArm" || kind === "utilityPole" || kind === "crossbar"
          ? "#77786e"
          : kind === "transformer"
            ? "#77776f"
            : "#e8d99d";
      mesh.setColorAt(index, new THREE.Color(color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [kind, placements]);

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
        roughness={kind === "lamp" ? 0.5 : 0.8}
        metalness={kind === "lamp" || kind === "transformer" ? 0.28 : 0.12}
        emissive={kind === "lamp" ? "#7d6f4c" : "#000000"}
        emissiveIntensity={kind === "lamp" ? 0.14 : 0}
      />
    </instancedMesh>
  );
}

function createWireGeometry(placements: UrbanPlacement[]): THREE.BufferGeometry | null {
  const byRoad = new Map<string, UrbanPlacement[]>();
  for (const placement of placements) {
    const roadPlacements = byRoad.get(placement.roadId) ?? [];
    roadPlacements.push(placement);
    byRoad.set(placement.roadId, roadPlacements);
  }

  const vertices: number[] = [];
  for (const roadPlacements of byRoad.values()) {
    roadPlacements.sort((left, right) => left.distanceAlongRoad - right.distanceAlongRoad);
    for (let index = 1; index < roadPlacements.length; index += 1) {
      const start = roadPlacements[index - 1]!;
      const end = roadPlacements[index]!;
      const span = Math.hypot(end.x - start.x, end.z - start.z);
      if (span > 82) continue;
      for (let segment = 0; segment < 6; segment += 1) {
        for (const offset of [-0.22, 0.22]) {
          const t0 = segment / 6;
          const t1 = (segment + 1) / 6;
          const sag0 = 0.34 * 4 * t0 * (1 - t0);
          const sag1 = 0.34 * 4 * t1 * (1 - t1);
          const acrossStart = { x: Math.sin(start.yaw) * offset, z: Math.cos(start.yaw) * offset };
          const acrossEnd = { x: Math.sin(end.yaw) * offset, z: Math.cos(end.yaw) * offset };
          vertices.push(
            start.x + acrossStart.x + (end.x + acrossEnd.x - start.x - acrossStart.x) * t0,
            5.3 - sag0,
            start.z + acrossStart.z + (end.z + acrossEnd.z - start.z - acrossStart.z) * t0,
            start.x + acrossStart.x + (end.x + acrossEnd.x - start.x - acrossStart.x) * t1,
            5.3 - sag1,
            start.z + acrossStart.z + (end.z + acrossEnd.z - start.z - acrossStart.z) * t1,
          );
        }
      }
    }
  }

  if (vertices.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

export function StreetFurniture({
  streetLights,
  utilityPoles,
}: {
  streetLights: UrbanPlacement[];
  utilityPoles: UrbanPlacement[];
}) {
  const wireGeometry = useMemo(() => createWireGeometry(utilityPoles), [utilityPoles]);

  return (
    <group name="mapped-roadside-furniture">
      <FixtureInstances placements={streetLights} kind="lightPole" />
      <FixtureInstances placements={streetLights} kind="lightArm" />
      <FixtureInstances placements={streetLights} kind="lamp" />
      <FixtureInstances placements={utilityPoles} kind="utilityPole" />
      <FixtureInstances placements={utilityPoles} kind="crossbar" />
      <FixtureInstances
        placements={utilityPoles.filter((placement) => placement.variant === 0)}
        kind="transformer"
      />
      {wireGeometry ? (
        <lineSegments geometry={wireGeometry} frustumCulled>
          <lineBasicMaterial color="#403f38" transparent opacity={0.72} />
        </lineSegments>
      ) : null}
    </group>
  );
}
