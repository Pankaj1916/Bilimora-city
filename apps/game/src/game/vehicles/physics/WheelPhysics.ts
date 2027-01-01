import { useRapier } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import type { VehicleConfig } from "@virtual-bilimora/shared-types";

type RapierRuntime = ReturnType<typeof useRapier>;
const offsetsByVehicle = new WeakMap<VehicleConfig, THREE.Vector3[]>();
const rayOrigin = { x: 0, y: 0, z: 0 };
const rayOffset = new THREE.Vector3();
const rayQuaternion = new THREE.Quaternion();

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
  const restLength = 0.5;
  const springRate = (vehicle.mass * 9.81) / (wheelCount * 0.2);
  const damping = vehicle.mass * 0.72;
  const verticalVelocity = body.linvel().y;
  const maxRayLength = 0.98;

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
    if (compression <= 0) continue;
    const force = Math.max(
      0,
      Math.min(vehicle.mass * 9.81, compression * springRate - verticalVelocity * damping),
    );
    body.applyImpulseAtPoint(
      { x: 0, y: force * Math.min(delta, 0.05), z: 0 },
      { x: rayOrigin.x, y: rayOrigin.y - hit.timeOfImpact, z: rayOrigin.z },
      true,
    );
  }
}
