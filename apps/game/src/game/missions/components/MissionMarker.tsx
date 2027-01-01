import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getActiveObjective } from "../core/MissionEngine";
import { useMissionStore } from "../stores/mission-store";

export function MissionMarker() {
  const group = useRef<THREE.Group>(null);
  const missions = useMissionStore((state) => state.playerMissions);
  const tracked = missions.find(
    ({ status, tracked: isTracked }) => status === "active" && isTracked,
  );
  const objective = tracked ? getActiveObjective(tracked.mission, tracked.objectives) : undefined;
  const location = objective && "location" in objective ? objective.location : null;
  const position = useMemo(
    () => (location ? ([location.x, location.y, location.z] as [number, number, number]) : null),
    [location?.x, location?.y, location?.z],
  );

  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.6;
  });

  if (!position || !objective) return null;
  return (
    <group ref={group} position={position} name={`mission-marker-${objective.id}`}>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.28, 40]} />
        <meshBasicMaterial color="#f2c46f" transparent opacity={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.45, 0]}>
        <cylinderGeometry args={[0.025, 0.12, 2.7, 8, 1, true]} />
        <meshBasicMaterial
          color="#f2c46f"
          transparent
          opacity={0.22}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 2.9, 0]}>
        <octahedronGeometry args={[0.35, 0]} />
        <meshStandardMaterial
          color="#fff0c4"
          emissive="#efaa45"
          emissiveIntensity={0.8}
          metalness={0.25}
          roughness={0.32}
        />
      </mesh>
    </group>
  );
}
