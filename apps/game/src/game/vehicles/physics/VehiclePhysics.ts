import { useRapier } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import type { VehicleConfig } from "@virtual-bilimora/shared-types";
import type { VehicleControls } from "../core/VehicleTypes";
import { calculateDriveAcceleration } from "../core/VehicleTypes";
import { applyWheelSuspension } from "./WheelPhysics";

type RapierRuntime = ReturnType<typeof useRapier>;

export function stepVehiclePhysics(
  body: RapierRigidBody,
  runtime: RapierRuntime,
  vehicle: VehicleConfig,
  controls: VehicleControls,
  delta: number,
  smoothedSteering: { current: number },
): { forwardSpeed: number; steering: number } {
  const dt = Math.min(delta, 0.05);
  const rotation = body.rotation();
  const orientation = new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(orientation).setY(0).normalize();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(orientation).setY(0).normalize();
  const velocity = body.linvel();
  const forwardSpeed = velocity.x * forward.x + velocity.z * forward.z;
  const sideSpeed = velocity.x * right.x + velocity.z * right.z;
  const acceleration = calculateDriveAcceleration(controls.throttle, forwardSpeed, vehicle);

  const canAccelerate =
    Math.abs(forwardSpeed) <
      (forwardSpeed < 0 ? (vehicle.maxReverseSpeedKph * 0.65) / 3.6 : vehicle.maxSpeedKph / 3.6) ||
    Math.sign(acceleration) !== Math.sign(forwardSpeed);
  if (acceleration && canAccelerate) {
    const impulse = acceleration * vehicle.mass * dt;
    body.applyImpulse({ x: forward.x * impulse, y: 0, z: forward.z * impulse }, true);
  }
  if (controls.handbrake && Math.abs(forwardSpeed) > 0.1) {
    const brakeDelta = Math.min(Math.abs(forwardSpeed), vehicle.brakingForce * dt * 0.9);
    const impulse = -Math.sign(forwardSpeed) * brakeDelta * vehicle.mass;
    body.applyImpulse({ x: forward.x * impulse, y: 0, z: forward.z * impulse }, true);
  }

  const grip = controls.handbrake ? 1.25 : vehicle.category === "motorcycle" ? 6.5 : 8;
  const lateralImpulse = -sideSpeed * vehicle.mass * Math.min(grip * dt, 0.8);
  body.applyImpulse({ x: right.x * lateralImpulse, y: 0, z: right.z * lateralImpulse }, true);
  if (controls.throttle === 0 && !controls.handbrake && Math.abs(forwardSpeed) > 0.02) {
    const drag = -Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed), 0.35 * dt);
    body.applyImpulse(
      { x: forward.x * drag * vehicle.mass, y: 0, z: forward.z * drag * vehicle.mass },
      true,
    );
  }

  const reverseFactor = forwardSpeed < -0.15 ? -1 : 1;
  smoothedSteering.current = THREE.MathUtils.damp(
    smoothedSteering.current,
    controls.steering,
    9,
    dt,
  );
  const speedFactor = THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 4, 0, 1);
  const yawRate =
    smoothedSteering.current * vehicle.steeringSensitivity * speedFactor * reverseFactor;
  body.setAngvel({ x: 0, y: yawRate, z: 0 }, true);

  const maxForward = vehicle.maxSpeedKph / 3.6;
  const maxReverse = (vehicle.maxReverseSpeedKph * 0.65) / 3.6;
  const nextVelocity = body.linvel();
  const nextForwardSpeed = nextVelocity.x * forward.x + nextVelocity.z * forward.z;
  const clampedSpeed = THREE.MathUtils.clamp(nextForwardSpeed, -maxReverse, maxForward);
  if (clampedSpeed !== nextForwardSpeed) {
    body.setLinvel(
      {
        x: nextVelocity.x + forward.x * (clampedSpeed - nextForwardSpeed),
        y: nextVelocity.y,
        z: nextVelocity.z + forward.z * (clampedSpeed - nextForwardSpeed),
      },
      true,
    );
  }

  applyWheelSuspension(body, runtime, vehicle, dt);
  return { forwardSpeed, steering: smoothedSteering.current };
}

export function getForwardSpeed(body: RapierRigidBody): number {
  const rotation = body.rotation();
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(
    new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w),
  );
  const velocity = body.linvel();
  return velocity.x * forward.x + velocity.z * forward.z;
}

export function getBodyYaw(body: RapierRigidBody): number {
  const rotation = body.rotation();
  return new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w),
    "YXZ",
  ).y;
}
