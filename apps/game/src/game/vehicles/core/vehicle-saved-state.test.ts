import { describe, expect, it } from "vitest";
import { defaultVehicleCatalog } from "@virtual-bilimora/game-config";
import type { PlayerVehicleState } from "@virtual-bilimora/shared-types";
import type { VehicleSpawnPoint } from "./VehicleTypes";
import { getGroundedVehicleCenterY } from "./VehicleTypes";
import { restoreVehicleState } from "./vehicle-saved-state";

const vehicle = defaultVehicleCatalog.find((item) => item.category === "car")!;
const fallback: VehicleSpawnPoint = {
  vehicleId: vehicle.id,
  position: { x: 12, y: getGroundedVehicleCenterY(vehicle), z: -8 },
  rotationY: 0.4,
};
const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };

function savedState(y: number): PlayerVehicleState {
  return {
    vehicleId: vehicle.id,
    worldId: vehicle.worldId,
    position: { x: 20, y, z: 15 },
    rotationY: 1.2,
    health: vehicle.health - 10,
  };
}

describe("restoreVehicleState", () => {
  it("uses the grounded road spawn while saved vehicles are still loading", () => {
    const restored = restoreVehicleState(undefined, vehicle, fallback, bounds);

    expect(restored.spawn).toBe(fallback);
    expect(restored.health).toBe(vehicle.health);
  });

  it("uses the grounded road spawn when a saved vehicle is airborne", () => {
    const restored = restoreVehicleState(savedState(5), vehicle, fallback, bounds);

    expect(restored.spawn).toBe(fallback);
    expect(restored.health).toBe(vehicle.health);
  });

  it("normalizes a valid saved pose to grounded height", () => {
    const restored = restoreVehicleState(
      savedState(getGroundedVehicleCenterY(vehicle) + 0.1),
      vehicle,
      fallback,
      bounds,
    );

    expect(restored.spawn.position).toEqual({
      x: 20,
      y: getGroundedVehicleCenterY(vehicle),
      z: 15,
    });
    expect(restored.spawn.rotationY).toBe(1.2);
    expect(restored.health).toBe(vehicle.health - 10);
  });
});
