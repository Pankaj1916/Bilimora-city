import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BallCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import { useRapier } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import type {
  GameCoordinate,
  VehicleConfig,
  WorldCoordinateBounds,
} from "@virtual-bilimora/shared-types";
import { defaultPlayerConfig } from "@virtual-bilimora/game-config";
import {
  isVehicleExitWithinBounds,
  getVehicleExitCandidates,
  calculateCollisionDamage,
  speedToKph,
} from "../core/VehicleTypes";
import type { VehicleRuntimePose, VehicleSpawnPoint } from "../core/VehicleTypes";
import { vehicleControls } from "../core/vehicle-controls";
import { useVehicleStore, savePlayerVehicleState } from "../stores/vehicle-store";
import { stepVehiclePhysics, getBodyYaw, getForwardSpeed } from "../physics/VehiclePhysics";
import { applyWheelSuspension } from "../physics/WheelPhysics";
import { ProceduralVehicleModel } from "./ProceduralVehicleModel";
import { VehicleCamera } from "../camera/VehicleCamera";
import { wheelContactOffsets } from "../physics/WheelPhysics";

interface VehicleProps {
  vehicle: VehicleConfig;
  spawn: VehicleSpawnPoint;
  bounds: WorldCoordinateBounds;
  health: number;
}

function getSafeExitPosition(
  body: RapierRigidBody,
  vehicle: VehicleConfig,
  bounds: WorldCoordinateBounds,
  world: ReturnType<typeof useRapier>["world"],
  rapier: ReturnType<typeof useRapier>["rapier"],
): GameCoordinate | null {
  const translation = body.translation();
  const position = { x: translation.x, y: translation.y, z: translation.z };
  const candidates = getVehicleExitCandidates(position, getBodyYaw(body), vehicle.dimensions.width);
  const origin = body.translation();
  for (const candidate of candidates) {
    if (!isVehicleExitWithinBounds(candidate, bounds)) continue;
    const dx = candidate.x - origin.x;
    const dz = candidate.z - origin.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.1) continue;
    const obstructionRay = new rapier.Ray(
      { x: origin.x, y: origin.y + 0.1, z: origin.z },
      { x: dx / distance, y: 0, z: dz / distance },
    );
    const obstruction = world.castRay(
      obstructionRay,
      Math.max(0, distance - 0.25),
      true,
      undefined,
      undefined,
      undefined,
      body,
    );
    if (obstruction) continue;

    const groundRay = new rapier.Ray(
      { x: candidate.x, y: 5, z: candidate.z },
      { x: 0, y: -1, z: 0 },
    );
    const ground = world.castRay(groundRay, 5.5, true, undefined, undefined, undefined, body);
    if (!ground || ground.timeOfImpact < 3.2) continue;
    const floorY = 5 - ground.timeOfImpact;
    const playerCenterY =
      floorY + defaultPlayerConfig.capsuleHalfHeight + defaultPlayerConfig.capsuleRadius;
    const clearances = [
      { x: 1, y: 0, z: 0 },
      { x: -1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: 0, z: -1 },
    ];
    const blocked = clearances.some((direction) => {
      const ray = new rapier.Ray({ x: candidate.x, y: playerCenterY, z: candidate.z }, direction);
      return Boolean(
        world.castRay(
          ray,
          defaultPlayerConfig.capsuleRadius + 0.08,
          true,
          undefined,
          undefined,
          undefined,
          body,
        ),
      );
    });
    if (blocked) continue;
    return { ...candidate, y: playerCenterY };
  }
  return null;
}

export function Vehicle({ vehicle, spawn, bounds, health }: VehicleProps) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const steeringRef = useRef({ current: 0 });
  const steeringVisualRef = useRef({ current: 0 });
  const speedRef = useRef({ current: 0 });
  const brakingRef = useRef(false);
  const lastTelemetryRef = useRef(0);
  const boundaryMessageRef = useRef(false);
  const rapierRuntime = useRapier();
  const { rapier, world } = rapierRuntime;
  const headlights = useVehicleStore((state) => state.headlightsById[vehicle.id] ?? false);
  const wheelOffsets = useMemo(() => wheelContactOffsets(vehicle), [vehicle]);

  useEffect(() => {
    const handle = {
      category: vehicle.category,
      displayName: vehicle.displayName,
      getPose: (): VehicleRuntimePose => {
        const body = bodyRef.current;
        if (!body) {
          return { position: spawn.position, rotationY: spawn.rotationY, speedKph: 0, health };
        }
        const position = body.translation();
        return {
          position: { x: position.x, y: position.y, z: position.z },
          rotationY: getBodyYaw(body),
          speedKph: speedToKph(getForwardSpeed(body)),
          health: useVehicleStore.getState().healthById[vehicle.id] ?? health,
        };
      },
      getSeatPosition: (): GameCoordinate => {
        const body = bodyRef.current;
        if (!body) return spawn.position;
        const position = body.translation();
        const yaw = getBodyYaw(body);
        const offsetX = -vehicle.dimensions.width * 0.18;
        const offsetZ = -vehicle.dimensions.length * 0.12;
        const cosYaw = Math.cos(yaw);
        const sinYaw = Math.sin(yaw);
        return {
          x: position.x + cosYaw * offsetX + sinYaw * offsetZ,
          y: position.y + vehicle.dimensions.height * 0.12,
          z: position.z - sinYaw * offsetX + cosYaw * offsetZ,
        };
      },
      findSafeExit: () =>
        bodyRef.current
          ? getSafeExitPosition(bodyRef.current, vehicle, bounds, world, rapier)
          : null,
      saveState: (pose: VehicleRuntimePose) => savePlayerVehicleState(vehicle.id, pose),
    };
    useVehicleStore.getState().register(vehicle.id, handle, health);
    return () => useVehicleStore.getState().unregister(vehicle.id);
  }, [bounds, health, rapier, spawn, vehicle, world]);

  useFrame((state, delta) => {
    const body = bodyRef.current;
    if (!body) return;
    const speed = getForwardSpeed(body);
    speedRef.current.current = speed;
    const isActive = useVehicleStore.getState().activeVehicleId === vehicle.id;
    brakingRef.current = isActive && (vehicleControls.throttle < 0 || vehicleControls.handbrake);
    if (isActive) {
      const effectiveControls =
        useVehicleStore.getState().healthById[vehicle.id] === 0
          ? { throttle: 0, steering: 0, handbrake: true, horn: false }
          : vehicleControls;
      const output = stepVehiclePhysics(
        body,
        rapierRuntime,
        vehicle,
        effectiveControls,
        delta,
        steeringRef.current,
      );
      steeringVisualRef.current.current = output.steering;
      const gear =
        output.forwardSpeed < -0.4
          ? "R"
          : Math.abs(output.forwardSpeed) > 0.4 || vehicleControls.throttle > 0
            ? "D"
            : "P";
      if (state.clock.elapsedTime - lastTelemetryRef.current >= 0.16) {
        const position = body.translation();
        useVehicleStore.getState().updateTelemetry(
          vehicle.id,
          {
            position: { x: position.x, y: position.y, z: position.z },
            rotationY: getBodyYaw(body),
            speedKph: speedToKph(output.forwardSpeed),
            health: useVehicleStore.getState().healthById[vehicle.id] ?? health,
          },
          gear,
        );
        useVehicleStore.getState().setHandbrake(vehicleControls.handbrake);
        lastTelemetryRef.current = state.clock.elapsedTime;
      }
    } else {
      steeringRef.current.current = 0;
      steeringVisualRef.current.current = 0;
      if (Math.abs(speed) > 0.02) {
        body.applyImpulse(
          {
            x: -body.linvel().x * vehicle.mass * Math.min(delta * 0.18, 0.025),
            y: 0,
            z: -body.linvel().z * vehicle.mass * Math.min(delta * 0.18, 0.025),
          },
          true,
        );
      }
    }
    if (!isActive) {
      applyWheelSuspension(body, rapierRuntime, vehicle, delta);
    }
    if (vehicle.category === "motorcycle") {
      const rotation = body.rotation();
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(
        new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w),
      );
      const angular = body.angvel();
      body.applyTorqueImpulse(
        {
          x: (-up.z * 9 - angular.x * 2.5) * vehicle.mass * delta,
          y: 0,
          z: (up.x * 9 - angular.z * 2.5) * vehicle.mass * delta,
        },
        true,
      );
    }
    const position = body.translation();
    const margin = Math.max(width, length) / 2;
    const constrained = {
      x: THREE.MathUtils.clamp(position.x, bounds.minX + margin, bounds.maxX - margin),
      y: position.y,
      z: THREE.MathUtils.clamp(position.z, bounds.minZ + margin, bounds.maxZ - margin),
    };
    const outside = constrained.x !== position.x || constrained.z !== position.z;
    if (outside) {
      body.setTranslation(constrained, true);
      const velocity = body.linvel();
      body.setLinvel(
        {
          x: constrained.x === position.x ? velocity.x : 0,
          y: velocity.y,
          z: constrained.z === position.z ? velocity.z : 0,
        },
        true,
      );
      if (isActive && !boundaryMessageRef.current) {
        useVehicleStore.getState().setMessage("You have reached the edge of the mapped world.");
        boundaryMessageRef.current = true;
      }
    } else {
      boundaryMessageRef.current = false;
    }
  });

  const { width, height, length } = vehicle.dimensions;
  return (
    <>
      <RigidBody
        ref={bodyRef}
        name={`vehicle-${vehicle.id}`}
        type="dynamic"
        colliders={false}
        position={[spawn.position.x, spawn.position.y, spawn.position.z]}
        rotation={[0, spawn.rotationY, 0]}
        enabledRotations={
          vehicle.category === "motorcycle" ? [false, true, false] : [false, true, false]
        }
        linearDamping={0.12}
        angularDamping={vehicle.category === "motorcycle" ? 2.4 : 1.1}
        ccd
        canSleep={false}
        onCollisionEnter={() => {
          const body = bodyRef.current;
          if (!body) return;
          const velocity = body.linvel();
          const damage = calculateCollisionDamage(Math.hypot(velocity.x, velocity.y, velocity.z));
          if (damage > 0) useVehicleStore.getState().damage(vehicle.id, damage);
        }}
      >
        <CuboidCollider
          args={[
            width * (vehicle.category === "motorcycle" ? 0.32 : 0.44),
            height * 0.19,
            length * (vehicle.category === "motorcycle" ? 0.31 : 0.37),
          ]}
          position={[0, -height * 0.05, 0]}
          friction={vehicle.category === "motorcycle" ? 0.7 : 0.85}
          restitution={0.02}
        />
        {wheelOffsets.map((offset, index) => (
          <BallCollider
            key={index}
            args={[vehicle.dimensions.wheelRadius]}
            position={[offset.x, vehicle.dimensions.wheelRadius - height / 2, offset.z]}
            friction={vehicle.category === "motorcycle" ? 0.95 : 1.1}
            restitution={0.01}
          />
        ))}
        <ProceduralVehicleModel
          vehicle={vehicle}
          speedRef={speedRef.current}
          steeringRef={steeringVisualRef.current}
          brakingRef={brakingRef}
          headlights={headlights}
        />
      </RigidBody>
      <VehicleCamera bodyRef={bodyRef} vehicle={vehicle} />
    </>
  );
}
