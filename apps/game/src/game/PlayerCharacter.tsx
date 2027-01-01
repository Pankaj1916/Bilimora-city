import { useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PlayerMotion } from "@/store/game-store";

interface CharacterProps {
  motionRef: MutableRefObject<PlayerMotion>;
  facingRef: MutableRefObject<number>;
}

function BilimoraExplorer({ motionRef, facingRef }: CharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const angleDifference = Math.atan2(
      Math.sin(facingRef.current - root.rotation.y),
      Math.cos(facingRef.current - root.rotation.y),
    );
    root.rotation.y += angleDifference * (1 - Math.exp(-9 * delta));

    const motion = motionRef.current;
    const moving = motion === "walking" || motion === "running";
    const frequency = motion === "running" ? 11 : 7;
    const swing = moving ? Math.sin(state.clock.elapsedTime * frequency) * 0.42 : 0;
    if (leftArmRef.current) leftArmRef.current.rotation.x = -swing;
    if (rightArmRef.current) rightArmRef.current.rotation.x = swing;
    if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
  });

  return (
    <group ref={rootRef} name="bilimora-city-explorer">
      <mesh castShadow position={[0, 1.22, 0]}>
        <capsuleGeometry args={[0.23, 0.58, 5, 10]} />
        <meshStandardMaterial color="#416d68" roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0, 0.84, 0]}>
        <cylinderGeometry args={[0.25, 0.22, 0.28, 8]} />
        <meshStandardMaterial color="#416d68" roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0, 1.77, 0]}>
        <cylinderGeometry args={[0.075, 0.085, 0.18, 8]} />
        <meshStandardMaterial color="#a86e4c" roughness={0.86} />
      </mesh>
      <mesh castShadow position={[0, 1.96, 0]}>
        <sphereGeometry args={[0.18, 12, 10]} />
        <meshStandardMaterial color="#b77c55" roughness={0.88} />
      </mesh>
      <mesh castShadow position={[0, 2.055, 0.018]} scale={[1, 0.58, 1]}>
        <sphereGeometry args={[0.18, 12, 8]} />
        <meshStandardMaterial color="#30251f" roughness={0.95} />
      </mesh>
      <mesh castShadow position={[0, 1.25, 0.23]}>
        <boxGeometry args={[0.36, 0.43, 0.18]} />
        <meshStandardMaterial color="#a36d42" roughness={0.96} />
      </mesh>
      <mesh castShadow position={[0, 1.5, 0.23]}>
        <boxGeometry args={[0.38, 0.08, 0.2]} />
        <meshStandardMaterial color="#c39b61" roughness={0.94} />
      </mesh>
      <mesh castShadow position={[0, 1.58, 0.025]}>
        <boxGeometry args={[0.065, 0.32, 0.035]} />
        <meshStandardMaterial color="#d5aa62" roughness={0.9} />
      </mesh>
      <group ref={leftArmRef} position={[-0.26, 1.48, 0]}>
        <mesh castShadow position={[0, -0.27, 0]}>
          <capsuleGeometry args={[0.075, 0.34, 4, 8]} />
          <meshStandardMaterial color="#416d68" roughness={0.92} />
        </mesh>
        <mesh castShadow position={[0, -0.51, 0]}>
          <sphereGeometry args={[0.075, 8, 6]} />
          <meshStandardMaterial color="#b77c55" roughness={0.88} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.26, 1.48, 0]}>
        <mesh castShadow position={[0, -0.27, 0]}>
          <capsuleGeometry args={[0.075, 0.34, 4, 8]} />
          <meshStandardMaterial color="#416d68" roughness={0.92} />
        </mesh>
        <mesh castShadow position={[0, -0.51, 0]}>
          <sphereGeometry args={[0.075, 8, 6]} />
          <meshStandardMaterial color="#b77c55" roughness={0.88} />
        </mesh>
      </group>
      <group ref={leftLegRef} position={[-0.13, 0.69, 0]}>
        <mesh castShadow position={[0, -0.25, 0]}>
          <capsuleGeometry args={[0.1, 0.38, 4, 8]} />
          <meshStandardMaterial color="#3d4943" roughness={0.96} />
        </mesh>
        <mesh castShadow position={[0, -0.51, -0.035]}>
          <boxGeometry args={[0.19, 0.13, 0.32]} />
          <meshStandardMaterial color="#58463a" roughness={0.9} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.13, 0.69, 0]}>
        <mesh castShadow position={[0, -0.25, 0]}>
          <capsuleGeometry args={[0.1, 0.38, 4, 8]} />
          <meshStandardMaterial color="#3d4943" roughness={0.96} />
        </mesh>
        <mesh castShadow position={[0, -0.51, -0.035]}>
          <boxGeometry args={[0.19, 0.13, 0.32]} />
          <meshStandardMaterial color="#58463a" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

export function PlayerCharacter(props: CharacterProps) {
  return <BilimoraExplorer {...props} />;
}
