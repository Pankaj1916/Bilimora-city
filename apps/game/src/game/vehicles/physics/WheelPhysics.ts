import { useRapier } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import type { VehicleConfig } from "@virtual-bilimora/shared-types";
import { VEHICLE_SUSPENSION_TRAVEL } from "../core/VehicleTypes";

type RapierRuntime = ReturnType<typeof useRapier>;
const offsetsByVehicle = new WeakMap<VehicleConfig, THREE.Vector3[]>();
const rayOrigin = { x: 0, y: 0, z: 0 };
const rayOffset = new THREE.Vector3();
const rayQuaternion = new THREE.Quaternion();
const gravityMagnitude = 9.81;

export function wheelContactOffsets(vehicle: VehicleConfig): THREE.Vector3[] {
  const cached = offsetsByVehicle.get(vehicle);
  if (cached) return cached;
  const { width, wheelbase } = vehicle.dimensions;
  const frontZ = -wheelbase / 2;
  const rearZ = wheelbase / 2;
  switch (vehicle.category) {
    case "motorcycle":
      return rememberOffsets(vehicle, [
        new THREE.Vector3(0, 0, frontZ),
        new THREE.Vector3(0, 0, rearZ),
      ]);
    case "auto-rickshaw":
      return rememberOffsets(vehicle, [
        new THREE.Vector3(0, 0, frontZ),
        new THREE.Vector3(-width * 0.34, 0, rearZ),
        new THREE.Vector3(width * 0.34, 0, rearZ),
      ]);
    case "car":
      return rememberOffsets(vehicle, [
        new THREE.Vector3(-width / 2, 0, frontZ),
        new THREE.Vector3(width / 2, 0, frontZ),
        new THREE.Vector3(-width / 2, 0, rearZ),
        new THREE.Vector3(width / 2, 0, rearZ),
      ]);
  }
}

function rememberOffsets(vehicle: VehicleConfig, offsets: THREE.Vector3[]): THREE.Vector3[] {
  offsetsByVehicle.set(vehicle, offsets);
  return offsets;
}

export function calculateWheelSuspensionForce(
  compression: number,
  verticalVelocity: number,
  sprungMass: number,
): number {
  if (
    !Number.isFinite(compression) ||
    !Number.isFinite(verticalVelocity) ||
    !Number.isFinite(sprungMass) ||
    sprungMass <= 0
  ) {
    throw new RangeError("Wheel suspension inputs must be finite and sprung mass must be positive.");
  }
  if (compression <= 0) return 0;

  const springRate = (sprungMass * gravityMagnitude) / VEHICLE_SUSPENSION_TRAVEL;
  const damping = 2 * Math.sqrt(springRate * sprungMass) * 0.72;
  const springForce = Math.min(compression, VEHICLE_SUSPENSION_TRAVEL) * springRate;
  const dampingForce = verticalVelocity * damping;
  const maximumForce = sprungMass * gravityMagnitude * 1.5;
  return Math.max(0, Math.min(maximumForce, springForce - dampingForce));
}

export function applyWheelSuspension(
  body: RapierRigidBody,
  runtime: RapierRuntime,
  vehicle: VehicleConfig,
  delta: number,
): void {
  const translation = body.translation();
  const rotation = body.rotation();
  rayQuaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  const wheelOffsets = wheelContactOffsets(vehicle);
  const wheelCount = wheelOffsets.length;
  const sprungMass = vehicle.mass / wheelCount;
  const restLength = vehicle.dimensions.wheelRadius * 0.7 + VEHICLE_SUSPENSION_TRAVEL;
  const verticalVelocity = body.linvel().y;
  const maxRayLength = restLength + VEHICLE_SUSPENSION_TRAVEL;

  for (const offset of wheelOffsets) {
    rayOffset
      .copy(offset)
      .setY(-(vehicle.dimensions.height / 2 - vehicle.dimensions.wheelRadius * 0.7))
      .applyQuaternion(rayQuaternion);
    rayOrigin.x = translation.x + rayOffset.x;
    rayOrigin.y = translation.y + rayOffset.y;
    rayOrigin.z = translation.z + rayOffset.z;
    const ray = new runtime.rapier.Ray(rayOrigin, { x: 0, y: -1, z: 0 });
    const hit = runtime.world.castRay(
      ray,
      maxRayLength,
      true,
      undefined,
      undefined,
      undefined,
      body,
    );
    if (!hit) continue;
    const compression = restLength - hit.timeOfImpact;
    const force = calculateWheelSuspensionForce(compression, verticalVelocity, sprungMass);
    if (force <= 0) continue;
    body.applyImpulseAtPoint(
      { x: 0, y: force * Math.min(delta, 0.05), z: 0 },
      { x: rayOrigin.x, y: rayOrigin.y - hit.timeOfImpact, z: rayOrigin.z },
      true,
    );
  }
}
