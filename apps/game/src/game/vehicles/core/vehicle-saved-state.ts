import type {
  PlayerVehicleState,
  VehicleConfig,
  WorldCoordinateBounds,
} from "@virtual-bilimora/shared-types";
import type { VehicleSpawnPoint } from "./VehicleTypes";
import {
  getGroundedVehicleCenterY,
  isVehicleAtGroundedHeight,
  isVehicleExitWithinBounds,
} from "./VehicleTypes";

export interface RestoredVehicleState {
  spawn: VehicleSpawnPoint;
  health: number;
}

function isValidSavedState(
  state: PlayerVehicleState | undefined,
  vehicle: VehicleConfig,
  bounds: WorldCoordinateBounds,
): state is PlayerVehicleState {
  return Boolean(
    state &&
    state.vehicleId === vehicle.id &&
    state.worldId === vehicle.worldId &&
    isVehicleAtGroundedHeight(state.position.y, vehicle) &&
    Number.isFinite(state.position.x) &&
    Number.isFinite(state.position.y) &&
    Number.isFinite(state.position.z) &&
    state.position.y >= 0.2 &&
    state.position.y <= 25 &&
    Number.isFinite(state.rotationY) &&
    state.health >= 0 &&
    state.health <= vehicle.health &&
    isVehicleExitWithinBounds(state.position, bounds),
  );
}

export function restoreVehicleState(
  saved: PlayerVehicleState | undefined,
  vehicle: VehicleConfig,
  fallback: VehicleSpawnPoint,
  bounds: WorldCoordinateBounds,
): RestoredVehicleState {
  if (!isValidSavedState(saved, vehicle, bounds)) {
    return { spawn: fallback, health: vehicle.health };
  }

  return {
    spawn: {
      vehicleId: vehicle.id,
      position: { ...saved.position, y: getGroundedVehicleCenterY(vehicle) },
      rotationY: saved.rotationY,
    },
    health: saved.health,
  };
}
