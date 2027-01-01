import type {
  GameCoordinate,
  VehicleCategory,
  VehicleConfig,
  WorldCoordinateBounds,
} from "@virtual-bilimora/shared-types";

export const VEHICLE_SUSPENSION_TRAVEL = 0.2;
export const VEHICLE_GROUND_CLEARANCE = 0.02;

export interface VehicleSpawnPoint {
  vehicleId: string;
  position: GameCoordinate;
  rotationY: number;
}

export interface VehicleControls {
  throttle: number;
  steering: number;
  handbrake: boolean;
  horn: boolean;
}

export interface VehicleRuntimePose {
  position: GameCoordinate;
  rotationY: number;
  speedKph: number;
  health: number;
}

export function getGroundedVehicleCenterY(vehicle: VehicleConfig): number {
  return vehicle.dimensions.height / 2 + VEHICLE_GROUND_CLEARANCE;
}

export function isVehicleAtGroundedHeight(positionY: number, vehicle: VehicleConfig): boolean {
  return (
    Number.isFinite(positionY) &&
    Math.abs(positionY - getGroundedVehicleCenterY(vehicle)) <= VEHICLE_SUSPENSION_TRAVEL
  );
}

export function speedToKph(speedMetersPerSecond: number): number {
  return Math.round(Math.abs(speedMetersPerSecond) * 3.6);
}

export function calculateDriveAcceleration(
  throttle: number,
  speedMetersPerSecond: number,
  vehicle: VehicleConfig,
): number {
  if (throttle === 0) return 0;
  const wantsForward = throttle > 0;
  const isMovingAgainstInput =
    Math.abs(speedMetersPerSecond) > 0.5 &&
    Math.sign(speedMetersPerSecond) !== (wantsForward ? 1 : -1);
  if (isMovingAgainstInput) return -Math.sign(speedMetersPerSecond) * vehicle.brakingForce;
  if (!wantsForward && vehicle.category === "motorcycle") {
    return speedMetersPerSecond > 0.15 ? -vehicle.brakingForce : 0;
  }
  return throttle * vehicle.acceleration;
}

export function calculateCollisionDamage(relativeSpeedMetersPerSecond: number): number {
  if (!Number.isFinite(relativeSpeedMetersPerSecond) || relativeSpeedMetersPerSecond < 4) return 0;
  return Math.min(100, Math.floor((relativeSpeedMetersPerSecond - 4) * 2.4));
}

export function getVehicleExitCandidates(
  position: GameCoordinate,
  rotationY: number,
  vehicleWidth: number,
): GameCoordinate[] {
  const forwardX = -Math.sin(rotationY);
  const forwardZ = -Math.cos(rotationY);
  const rightX = Math.cos(rotationY);
  const rightZ = -Math.sin(rotationY);
  const sideDistance = vehicleWidth / 2 + 0.95;
  const rearDistance = vehicleWidth / 2 + 1.1;
  return [
    { x: position.x + rightX * sideDistance, y: 1.05, z: position.z + rightZ * sideDistance },
    { x: position.x - rightX * sideDistance, y: 1.05, z: position.z - rightZ * sideDistance },
    { x: position.x - forwardX * rearDistance, y: 1.05, z: position.z - forwardZ * rearDistance },
    { x: position.x + forwardX * rearDistance, y: 1.05, z: position.z + forwardZ * rearDistance },
  ];
}

export function isVehicleExitWithinBounds(
  position: GameCoordinate,
  bounds: WorldCoordinateBounds,
): boolean {
  return (
    Number.isFinite(position.x) &&
    Number.isFinite(position.y) &&
    Number.isFinite(position.z) &&
    position.x >= bounds.minX &&
    position.x <= bounds.maxX &&
    position.z >= bounds.minZ &&
    position.z <= bounds.maxZ
  );
}

export function vehicleCategoryLabel(category: VehicleCategory): string {
  switch (category) {
    case "car":
      return "Car";
    case "motorcycle":
      return "Motorcycle";
    case "auto-rickshaw":
      return "Auto-rickshaw";
  }
}
