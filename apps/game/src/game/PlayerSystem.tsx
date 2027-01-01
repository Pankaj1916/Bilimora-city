import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import { defaultPlayerConfig } from "@virtual-bilimora/game-config";
import { useGameStore } from "@/store/game-store";
import type { PlayerMotion } from "@/store/game-store";
import { PlayerCharacter } from "./PlayerCharacter";
import { PlayerController } from "./PlayerController";
import { ThirdPersonCamera } from "./ThirdPersonCamera";
import { useVehicleStore } from "./vehicles/stores/vehicle-store";

export function PlayerSystem() {
  const bodyRef = useRef<RapierRigidBody>(null);
  const cameraYawRef = useRef(0);
  const facingRef = useRef(0);
  const motionRef = useRef<PlayerMotion>("idle");
  const spawnPosition = useGameStore((state) => state.player.spawnPosition);
  const isDriving = useVehicleStore((state) => state.activeVehicleId !== null);
  const totalHalfHeight = defaultPlayerConfig.capsuleHalfHeight + defaultPlayerConfig.capsuleRadius;

  useEffect(() => {
    bodyRef.current?.setEnabled(!isDriving);
  }, [isDriving]);

  useFrame(() => {
    const activeVehicleId = useVehicleStore.getState().activeVehicleId;
    const vehicle = activeVehicleId
      ? useVehicleStore.getState().runtimes[activeVehicleId]
      : undefined;
    const body = bodyRef.current;
    if (!body || !vehicle) return;
    body.setTranslation(vehicle.getSeatPosition(), true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  });

  return (
    <>
      <RigidBody
        ref={bodyRef}
        name="player-rigid-body"
        type="dynamic"
        colliders={false}
        position={[spawnPosition.x, spawnPosition.y, spawnPosition.z]}
        enabledRotations={[false, false, false]}
        linearDamping={0.05}
        angularDamping={8}
        ccd
        canSleep={false}
      >
        <CapsuleCollider
          args={[defaultPlayerConfig.capsuleHalfHeight, defaultPlayerConfig.capsuleRadius]}
          friction={0}
          restitution={0}
        />
        <group visible={!isDriving}>
          <group
            name="player-visuals"
            position={[0, -totalHalfHeight, 0]}
            userData={{ cameraIgnore: true }}
          >
            <PlayerCharacter motionRef={motionRef} facingRef={facingRef} />
          </group>
          <PlayerController
            bodyRef={bodyRef}
            cameraYawRef={cameraYawRef}
            facingRef={facingRef}
            motionRef={motionRef}
          />
        </group>
      </RigidBody>
      <ThirdPersonCamera bodyRef={bodyRef} yawRef={cameraYawRef} />
    </>
  );
}
