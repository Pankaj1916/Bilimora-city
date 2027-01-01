import { Component, useEffect, useMemo, useRef } from "react";
import type { ReactNode, MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { defaultPlayerConfig } from "@virtual-bilimora/game-config";
import { clone as cloneSkinnedModel } from "three/addons/utils/SkeletonUtils.js";
import * as THREE from "three";
import { useGameStore } from "@/store/game-store";
import type { PlayerMotion } from "@/store/game-store";

interface CharacterProps {
  motionRef: MutableRefObject<PlayerMotion>;
  facingRef: MutableRefObject<number>;
}

interface ErrorBoundaryProps extends CharacterProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class CharacterAssetBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <FallbackCharacter motionRef={this.props.motionRef} facingRef={this.props.facingRef} />
      );
    }
    return this.props.children;
  }
}

const clipForMotion: Record<PlayerMotion, string> = {
  idle: "Idle",
  walking: "Walking",
  running: "Running",
  jumping: "Jump",
  falling: "WalkJump",
  landing: "Standing",
};

function RiggedCharacter({ motionRef, facingRef }: CharacterProps) {
  const { scene, animations } = useGLTF(defaultPlayerConfig.modelPath);
  const rootRef = useRef<THREE.Group>(null);
  const model = useMemo(() => cloneSkinnedModel(scene), [scene]);
  const { actions, mixer } = useAnimations(animations, rootRef);
  const activeClipRef = useRef<string | null>(null);
  const setStatus = useGameStore((state) => state.setStatus);

  useEffect(() => {
    model.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    if (useGameStore.getState().status === "loading") setStatus("mainMenu");
    return () => {
      mixer.stopAllAction();
    };
  }, [model, mixer, setStatus]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const angleDifference = Math.atan2(
      Math.sin(facingRef.current - root.rotation.y),
      Math.cos(facingRef.current - root.rotation.y),
    );
    root.rotation.y += angleDifference * (1 - Math.exp(-9 * delta));

    const nextClip = clipForMotion[motionRef.current];
    if (activeClipRef.current === nextClip) return;
    const nextAction = actions[nextClip] ?? actions.Idle;
    if (!nextAction) return;
    const currentAction = activeClipRef.current ? actions[activeClipRef.current] : undefined;
    nextAction.reset().fadeIn(0.16).play();
    currentAction?.fadeOut(0.16);
    activeClipRef.current = nextClip;
  });

  return (
    <group ref={rootRef} name="rigged-player-character">
      <primitive object={model} dispose={null} />
    </group>
  );
}

function FallbackCharacter({ motionRef, facingRef }: CharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const setStatus = useGameStore((state) => state.setStatus);

  useEffect(() => {
    if (useGameStore.getState().status === "loading") setStatus("mainMenu");
  }, [setStatus]);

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
    const frequency = motion === "running" ? 12 : 8;
    const swing = moving ? Math.sin(state.clock.elapsedTime * frequency) * 0.48 : 0;
    if (leftArmRef.current) leftArmRef.current.rotation.x = -swing;
    if (rightArmRef.current) rightArmRef.current.rotation.x = swing;
    if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
    if (torsoRef.current) {
      torsoRef.current.position.y =
        motion === "jumping"
          ? 0.04
          : moving
            ? Math.abs(Math.sin(state.clock.elapsedTime * frequency * 2)) * 0.035
            : 0;
    }
  });

  return (
    <group ref={rootRef} name="procedural-fallback-character">
      <group ref={torsoRef}>
        <mesh castShadow position={[0, 1.05, 0]}>
          <capsuleGeometry args={[0.27, 0.74, 6, 10]} />
          <meshStandardMaterial color="#c5d2a8" roughness={0.72} />
        </mesh>
        <mesh castShadow position={[0, 1.83, 0]}>
          <sphereGeometry args={[0.22, 16, 12]} />
          <meshStandardMaterial color="#d5c4a5" roughness={0.78} />
        </mesh>
        <group ref={leftArmRef} position={[-0.34, 1.36, 0]}>
          <mesh castShadow position={[0, -0.31, 0]}>
            <capsuleGeometry args={[0.09, 0.48, 4, 8]} />
            <meshStandardMaterial color="#d5c4a5" roughness={0.78} />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[0.34, 1.36, 0]}>
          <mesh castShadow position={[0, -0.31, 0]}>
            <capsuleGeometry args={[0.09, 0.48, 4, 8]} />
            <meshStandardMaterial color="#d5c4a5" roughness={0.78} />
          </mesh>
        </group>
        <group ref={leftLegRef} position={[-0.15, 0.62, 0]}>
          <mesh castShadow position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.11, 0.48, 4, 8]} />
            <meshStandardMaterial color="#4b6259" roughness={0.85} />
          </mesh>
        </group>
        <group ref={rightLegRef} position={[0.15, 0.62, 0]}>
          <mesh castShadow position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.11, 0.48, 4, 8]} />
            <meshStandardMaterial color="#4b6259" roughness={0.85} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function PlayerCharacter(props: CharacterProps) {
  return (
    <CharacterAssetBoundary {...props}>
      <RiggedCharacter {...props} />
    </CharacterAssetBoundary>
  );
}
