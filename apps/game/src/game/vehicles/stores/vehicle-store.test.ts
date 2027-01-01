import { afterEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "@/store/game-store";
import { useVehicleStore } from "./vehicle-store";
import type { VehicleRuntimeHandle } from "./vehicle-store";

function runtime(overrides: Partial<VehicleRuntimeHandle> = {}): VehicleRuntimeHandle {
  return {
    category: "car",
    displayName: "Test car",
    getPose: () => ({
      position: { x: 10, y: 0.8, z: 20 },
      rotationY: 0.4,
      speedKph: 0,
      health: 80,
    }),
    getSeatPosition: () => ({ x: 10, y: 0.9, z: 19 }),
    findSafeExit: () => ({ x: 12, y: 1, z: 20 }),
    saveState: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

afterEach(() => {
  useVehicleStore.getState().reset();
  vi.restoreAllMocks();
});

describe("vehicle state transitions", () => {
  it("enters an available vehicle and restores player control after a safe exit", async () => {
    const saveState = vi.fn().mockResolvedValue(undefined);
    const playerSpawn = vi.spyOn(useGameStore.getState(), "setPlayerSpawnPosition");
    useVehicleStore.getState().register("car-1", runtime({ saveState }), 80);

    expect(useVehicleStore.getState().enter("car-1")).toBe(true);
    expect(useVehicleStore.getState().activeVehicleId).toBe("car-1");
    expect(useVehicleStore.getState().vehicleMode).toBe("enteringVehicle");
    useVehicleStore.getState().completeEnter("car-1");
    expect(useVehicleStore.getState().vehicleMode).toBe("driving");
    useVehicleStore.getState().exit();

    expect(useVehicleStore.getState().vehicleMode).toBe("exitingVehicle");
    expect(useVehicleStore.getState().activeVehicleId).toBe("car-1");
    useVehicleStore.getState().completeExit();
    expect(useVehicleStore.getState().vehicleMode).toBe("onFoot");
    expect(useVehicleStore.getState().activeVehicleId).toBeNull();
    expect(playerSpawn).toHaveBeenCalledWith({ x: 12, y: 1, z: 20 }, 0.4);
    expect(saveState).toHaveBeenCalledOnce();
    await Promise.resolve();
    expect(useVehicleStore.getState().message).toBe("Vehicle state saved.");
  });

  it("keeps the player in the vehicle when there is no safe exit", () => {
    useVehicleStore
      .getState()
      .register("car-1", runtime({ findSafeExit: () => null, saveState: vi.fn() }), 80);
    useVehicleStore.getState().enter("car-1");
    useVehicleStore.getState().completeEnter("car-1");
    useVehicleStore.getState().exit();

    expect(useVehicleStore.getState().activeVehicleId).toBe("car-1");
    expect(useVehicleStore.getState().vehicleMode).toBe("driving");
    expect(useVehicleStore.getState().message).toContain("safe place");
  });

  it("does not allow entry into a disabled vehicle", () => {
    useVehicleStore.getState().register("car-1", runtime(), 0);
    expect(useVehicleStore.getState().enter("car-1")).toBe(false);
    expect(useVehicleStore.getState().activeVehicleId).toBeNull();
    expect(useVehicleStore.getState().vehicleMode).toBe("onFoot");
  });

  it("refuses to exit while the vehicle is moving", () => {
    useVehicleStore.getState().register(
      "car-1",
      runtime({ getPose: () => ({ ...runtime().getPose(), speedKph: 8 }) }),
      80,
    );
    useVehicleStore.getState().enter("car-1");
    useVehicleStore.getState().completeEnter("car-1");
    useVehicleStore.getState().exit();

    expect(useVehicleStore.getState().vehicleMode).toBe("driving");
    expect(useVehicleStore.getState().message).toBe("Slow down and stop before exiting.");
  });
});
