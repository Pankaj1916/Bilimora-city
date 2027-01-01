import { useEffect, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import { defaultPlayerConfig } from "@virtual-bilimora/game-config";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { useGameStore } from "@/store/game-store";
import type { PlayerMotion } from "@/store/game-store";
import { useInteractionStore } from "./interaction/stores/interaction-store";
import { isTextInputTarget } from "./interaction/core/InteractionTypes";
import { useVehicleStore } from "./vehicles/stores/vehicle-store";

interface PlayerControllerProps {
  bodyRef: MutableRefObject<RapierRigidBody | null>;
  cameraYawRef: MutableRefObject<number>;
  facingRef: MutableRefObject<number>;
  motionRef: MutableRefObject<PlayerMotion>;
}

const movementKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight"]);

export function PlayerController({
  bodyRef,
  cameraYawRef,
  facingRef,
  motionRef,
}: PlayerControllerProps) {
  const { rapier, world } = useRapier();
  const keysRef = useRef(new Set<string>());
  const jumpQueuedRef = useRef(false);
  const previousGroundedRef = useRef(true);
  const landingUntilRef = useRef(0);
  const lastTelemetryTimeRef = useRef(0);
  const resetVersionRef = useRef(useGameStore.getState().playerResetVersion);
  const setPlayerMotion = useGameStore((state) => state.setPlayerMotion);
  const setPlayerPosition = useGameStore((state) => state.setPlayerPosition);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTextInputTarget(event.target)) return;
      if (useGameStore.getState().status !== "playing") return;
      if (useVehicleStore.getState().vehicleMode !== "onFoot") return;
      if (!movementKeys.has(event.code) && event.code !== "Space") return;
      event.preventDefault();
      keysRef.current.add(event.code);
      if (event.code === "Space" && !event.repeat) jumpQueuedRef.current = true;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.code);
    };
    const clearKeys = () => {
      keysRef.current.clear();
      jumpQueuedRef.current = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearKeys);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
    };
  }, []);

  useFrame((state, frameDelta) => {
    const body = bodyRef.current;
    if (!body) return;

    const store = useGameStore.getState();
    if (useVehicleStore.getState().vehicleMode !== "onFoot") {
      keysRef.current.clear();
      jumpQueuedRef.current = false;
      return;
    }
    const resetVersion = store.playerResetVersion;
    if (resetVersion !== resetVersionRef.current) {
      const spawnPosition = store.player.spawnPosition;
      body.setTranslation({ x: spawnPosition.x, y: spawnPosition.y, z: spawnPosition.z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      facingRef.current = store.player.rotationY;
      cameraYawRef.current = store.player.rotationY;
      motionRef.current = "idle";
      previousGroundedRef.current = true;
      landingUntilRef.current = 0;
      resetVersionRef.current = resetVersion;
    }

    if (store.status !== "playing") {
      keysRef.current.clear();
      jumpQueuedRef.current = false;
      return;
    }

    const delta = Math.min(frameDelta, 0.05);
    const position = body.translation();
    const velocity = body.linvel();
    if (useInteractionStore.getState().active) {
      keysRef.current.clear();
      jumpQueuedRef.current = false;
      body.setLinvel({ x: 0, y: velocity.y, z: 0 }, true);
      return;
    }
    const feetY =
      position.y - defaultPlayerConfig.capsuleHalfHeight - defaultPlayerConfig.capsuleRadius;
    const groundRay = new rapier.Ray(
      { x: position.x, y: feetY + 0.08, z: position.z },
      { x: 0, y: -1, z: 0 },
    );
    const groundHit = world.castRay(
      groundRay,
      defaultPlayerConfig.groundProbeDistance,
      true,
      undefined,
      undefined,
      undefined,
      body,
    );
    let grounded = groundHit !== null && velocity.y <= 0.45;

    const key = keysRef.current;
    const forwardAxis = Number(key.has("KeyW")) - Number(key.has("KeyS"));
    const rightAxis = Number(key.has("KeyD")) - Number(key.has("KeyA"));
    const inputLength = Math.hypot(forwardAxis, rightAxis);
    const inputScale = inputLength > 1 ? 1 / inputLength : 1;
    const yaw = cameraYawRef.current;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const directionX = (forwardX * forwardAxis + rightX * rightAxis) * inputScale;
    const directionZ = (forwardZ * forwardAxis + rightZ * rightAxis) * inputScale;
    const hasInput = inputLength > 0;
    const running = key.has("ShiftLeft") || key.has("ShiftRight");
    const targetSpeed = running ? defaultPlayerConfig.runSpeed : defaultPlayerConfig.walkSpeed;
    const desiredX = hasInput ? directionX * targetSpeed : 0;
    const desiredZ = hasInput ? directionZ * targetSpeed : 0;
    const blendRate = hasInput
      ? defaultPlayerConfig.acceleration
      : defaultPlayerConfig.deceleration;
    const nextX = THREE.MathUtils.damp(velocity.x, desiredX, blendRate, delta);
    const nextZ = THREE.MathUtils.damp(velocity.z, desiredZ, blendRate, delta);

    if (hasInput) facingRef.current = Math.atan2(directionX, directionZ);

    if (jumpQueuedRef.current && grounded) {
      body.setLinvel({ x: nextX, y: defaultPlayerConfig.jumpVelocity, z: nextZ }, true);
      jumpQueuedRef.current = false;
      grounded = false;
    } else {
      body.setLinvel(
        { x: nextX, y: grounded ? Math.min(velocity.y, 0) : velocity.y, z: nextZ },
        true,
      );
    }

    if (!grounded) {
      motionRef.current = velocity.y > 0.35 ? "jumping" : "falling";
    } else if (!previousGroundedRef.current) {
      landingUntilRef.current = performance.now() + 180;
      motionRef.current = "landing";
    } else if (performance.now() < landingUntilRef.current) {
      motionRef.current = "landing";
    } else if (hasInput) {
      motionRef.current = running ? "running" : "walking";
    } else {
      motionRef.current = "idle";
    }

    previousGroundedRef.current = grounded;
    setPlayerMotion(motionRef.current, grounded);
    if (state.clock.elapsedTime - lastTelemetryTimeRef.current >= 0.2) {
      setPlayerPosition(position, facingRef.current);
      lastTelemetryTimeRef.current = state.clock.elapsedTime;
    }
  });

  return null;
}
