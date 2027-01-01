import { useRef } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { defaultInteractionCatalog } from "@virtual-bilimora/game-config";
import { useInteractionStore } from "../stores/interaction-store";

function DoorLeaf({ hinge, doorId }: { hinge: [number, number, number]; doorId: string }) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const angle = useRef(0);
  const isOpen = useInteractionStore((state) => state.doorStates[doorId] ?? false);

  useFrame((_, delta) => {
    const goal = isOpen ? Math.PI / 2 : 0;
    angle.current = THREE.MathUtils.damp(angle.current, goal, 8, Math.min(delta, 0.05));
    const halfAngle = angle.current / 2;
    bodyRef.current?.setRotation(
      { x: 0, y: Math.sin(halfAngle), z: 0, w: Math.cos(halfAngle) },
      true,
    );
  });

  return (
    <RigidBody ref={bodyRef} type="fixed" colliders={false} position={hinge}>
      <CuboidCollider args={[0.82, 1.08, 0.08]} position={[0.82, 0, 0]} />
      <mesh position={[0.82, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.64, 2.16, 0.15]} />
        <meshStandardMaterial color="#75513a" roughness={0.82} />
      </mesh>
      <mesh position={[1.45, 0, 0.09]}>
        <sphereGeometry args={[0.055, 10, 8]} />
        <meshStandardMaterial color="#c89c57" metalness={0.65} roughness={0.3} />
      </mesh>
    </RigidBody>
  );
}

function DoorFrame({ center, doorId }: { center: [number, number, number]; doorId: string }) {
  return (
    <group>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.12, 1.2, 0.18]} position={[center[0] - 0.94, 1.2, center[2]]} />
        <CuboidCollider args={[0.12, 1.2, 0.18]} position={[center[0] + 0.94, 1.2, center[2]]} />
        <CuboidCollider args={[1.05, 0.12, 0.18]} position={[center[0], 2.3, center[2]]} />
      </RigidBody>
      <mesh position={[center[0] - 0.94, 1.2, center[2]]} castShadow>
        <boxGeometry args={[0.24, 2.4, 0.36]} />
        <meshStandardMaterial color="#d5c6a9" roughness={0.88} />
      </mesh>
      <mesh position={[center[0] + 0.94, 1.2, center[2]]} castShadow>
        <boxGeometry args={[0.24, 2.4, 0.36]} />
        <meshStandardMaterial color="#d5c6a9" roughness={0.88} />
      </mesh>
      <mesh position={[center[0], 2.3, center[2]]} castShadow>
        <boxGeometry args={[2.1, 0.24, 0.36]} />
        <meshStandardMaterial color="#b6a184" roughness={0.88} />
      </mesh>
      <DoorLeaf hinge={[center[0] - 0.82, 1.1, center[2]]} doorId={doorId} />
    </group>
  );
}

function GuideBoard({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.9, 0.78, 0.12]} position={[0, 1.55, 0]} />
        <CuboidCollider args={[0.09, 0.78, 0.09]} position={[-0.63, 0.78, 0]} />
        <CuboidCollider args={[0.09, 0.78, 0.09]} position={[0.63, 0.78, 0]} />
      </RigidBody>
      <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 1.55, 0.2]} />
        <meshStandardMaterial color="#9a7049" roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.55, 0.12]}>
        <boxGeometry args={[1.55, 1.28, 0.025]} />
        <meshStandardMaterial color="#e8dfc8" roughness={0.94} />
      </mesh>
      <mesh position={[-0.63, 0.78, 0]} castShadow>
        <boxGeometry args={[0.18, 1.56, 0.18]} />
        <meshStandardMaterial color="#705038" roughness={0.9} />
      </mesh>
      <mesh position={[0.63, 0.78, 0]} castShadow>
        <boxGeometry args={[0.18, 1.56, 0.18]} />
        <meshStandardMaterial color="#705038" roughness={0.9} />
      </mesh>
    </group>
  );
}

function DemoGuide({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.45, 0]} castShadow>
        <capsuleGeometry args={[0.34, 0.72, 4, 8]} />
        <meshStandardMaterial color="#66837a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.18, 0]} castShadow>
        <sphereGeometry args={[0.3, 16, 12]} />
        <meshStandardMaterial color="#c9936d" roughness={0.84} />
      </mesh>
      <mesh position={[0, 2.22, 0.02]}>
        <sphereGeometry args={[0.31, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#343e3b" roughness={0.86} />
      </mesh>
    </group>
  );
}

function DemoBench({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.88, 0.12, 0.34]} position={[0, 0.58, 0]} />
        <CuboidCollider args={[0.88, 0.12, 0.12]} position={[0, 1.04, -0.22]} />
      </RigidBody>
      <mesh position={[0, 0.58, 0]} castShadow>
        <boxGeometry args={[1.76, 0.18, 0.68]} />
        <meshStandardMaterial color="#866145" roughness={0.86} />
      </mesh>
      <mesh position={[0, 1.02, -0.22]} castShadow>
        <boxGeometry args={[1.76, 0.82, 0.18]} />
        <meshStandardMaterial color="#866145" roughness={0.86} />
      </mesh>
      {[-0.68, 0.68].map((x) => (
        <mesh key={x} position={[x, 0.3, 0]} castShadow>
          <boxGeometry args={[0.16, 0.6, 0.46]} />
          <meshStandardMaterial color="#4b4b42" roughness={0.84} />
        </mesh>
      ))}
    </group>
  );
}

export function InteractionProps({ spawn }: { spawn: { x: number; z: number } }) {
  const guide = defaultInteractionCatalog.find(({ id }) => id === "world-guide")!;
  const character = defaultInteractionCatalog.find(({ id }) => id === "sample-guide")!;
  const bench = defaultInteractionCatalog.find(({ id }) => id === "sample-bench")!;
  const entry = defaultInteractionCatalog.find(({ id }) => id === "sample-building-entry")!;
  const locked = defaultInteractionCatalog.find(({ id }) => id === "sample-locked-door")!;
  if (entry.kind !== "enter" || locked.kind !== "open") {
    throw new Error("Interaction demo catalog contains invalid door metadata");
  }
  const positionFor = (metadata: typeof guide, y: number): [number, number, number] => [
    spawn.x + metadata.placement!.x,
    y,
    spawn.z + metadata.placement!.z,
  ];
  const entryPosition = positionFor(entry, 0);
  const lockedPosition = positionFor(locked, 0);

  return (
    <group name="interaction-demo-props">
      <GuideBoard position={positionFor(guide, 0)} />
      <DemoGuide position={positionFor(character, 0)} />
      <DemoBench position={positionFor(bench, 0)} />
      <DoorFrame center={[entryPosition[0], 0, entryPosition[2]]} doorId={entry.doorId!} />
      <DoorFrame center={[lockedPosition[0], 0, lockedPosition[2]]} doorId={locked.doorId!} />
      <mesh position={[entryPosition[0], 2.72, entryPosition[2] - 0.1]}>
        <boxGeometry args={[2.8, 0.36, 0.09]} />
        <meshStandardMaterial color="#31544e" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function SampleInterior() {
  return (
    <group name="sample-interior">
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[5, 0.1, 6]} position={[0, -0.1, 0]} />
        <CuboidCollider args={[0.1, 2.5, 6]} position={[-5, 2.5, 0]} />
        <CuboidCollider args={[0.1, 2.5, 6]} position={[5, 2.5, 0]} />
        <CuboidCollider args={[5, 2.5, 0.1]} position={[0, 2.5, 6]} />
        <CuboidCollider args={[3.9, 2.5, 0.1]} position={[-1.1, 2.5, -6]} />
        <CuboidCollider args={[3.9, 2.5, 0.1]} position={[1.1, 2.5, -6]} />
        <CuboidCollider args={[1, 0.1, 0.1]} position={[0, 5, -6]} />
      </RigidBody>
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[10, 0.2, 12]} />
        <meshStandardMaterial color="#c6b59a" roughness={0.94} />
      </mesh>
      {[
        [-5, 2.5, 0, 0.2, 5, 12],
        [5, 2.5, 0, 0.2, 5, 12],
        [0, 2.5, 6, 10, 5, 0.2],
        [-3.9, 2.5, -6, 2.2, 5, 0.2],
        [3.9, 2.5, -6, 2.2, 5, 0.2],
        [0, 5, -6, 2, 0.2, 0.2],
      ].map(([x, y, z, width, height, depth], index) => (
        <mesh key={index} position={[x!, y!, z!]} receiveShadow>
          <boxGeometry args={[width!, height!, depth!]} />
          <meshStandardMaterial color="#eee6d8" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 3.5, -5.88]}>
        <boxGeometry args={[1.7, 0.25, 0.08]} />
        <meshStandardMaterial color="#647e70" roughness={0.85} />
      </mesh>
      <DoorLeaf hinge={[-0.82, 1.1, -5.88]} doorId="sample-room-exit" />
    </group>
  );
}
