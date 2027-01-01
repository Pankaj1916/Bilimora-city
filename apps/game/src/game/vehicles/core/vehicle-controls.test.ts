import { afterEach, describe, expect, it } from "vitest";
import { clearVehicleControls, updateVehicleKey, vehicleControls } from "./vehicle-controls";

afterEach(clearVehicleControls);

describe("vehicle keyboard controls", () => {
  it("tracks throttle, steering and handbrake without losing simultaneous keys", () => {
    expect(updateVehicleKey("KeyW", true)).toBe(true);
    updateVehicleKey("KeyA", true);
    updateVehicleKey("Space", true);
    expect(vehicleControls).toEqual({ throttle: 1, steering: -1, handbrake: true, horn: false });

    updateVehicleKey("KeyW", false);
    expect(vehicleControls.throttle).toBe(0);
    expect(vehicleControls.steering).toBe(-1);
    expect(vehicleControls.handbrake).toBe(true);
  });

  it("clears all held controls on blur and ignores unrelated keys", () => {
    updateVehicleKey("KeyV", true);
    expect(vehicleControls.horn).toBe(true);
    expect(updateVehicleKey("KeyE", true)).toBe(false);
    clearVehicleControls();
    expect(vehicleControls).toEqual({ throttle: 0, steering: 0, handbrake: false, horn: false });
  });
});
