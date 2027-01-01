import { describe, expect, it } from "vitest";
import { defaultVehicleCatalog } from "@virtual-bilimora/game-config";
import {
  calculateCollisionDamage,
  calculateDriveAcceleration,
  getGroundedVehicleCenterY,
  getVehicleExitCandidates,
  isVehicleAtGroundedHeight,
  isVehicleExitWithinBounds,
  speedToKph,
  vehicleCategoryLabel,
} from "./VehicleTypes";

const car = defaultVehicleCatalog.find((vehicle) => vehicle.category === "car")!;
const motorcycle = defaultVehicleCatalog.find((vehicle) => vehicle.category === "motorcycle")!;

describe("vehicle behavior helpers", () => {
  it("converts speed to rounded absolute km/h", () => {
    expect(speedToKph(10)).toBe(36);
    expect(speedToKph(-2.5)).toBe(9);
  });

  it("brakes before reversing and allows a car to reverse from a stop", () => {
    expect(calculateDriveAcceleration(-1, 7, car)).toBe(-car.brakingForce);
    expect(calculateDriveAcceleration(1, -3, car)).toBe(car.brakingForce);
    expect(calculateDriveAcceleration(-1, 0, car)).toBe(-car.acceleration);
  });

  it("keeps motorcycles from reversing and ignores minor impact damage", () => {
    expect(calculateDriveAcceleration(-1, 0, motorcycle)).toBe(0);
    expect(calculateDriveAcceleration(-1, 3, motorcycle)).toBe(-motorcycle.brakingForce);
    expect(calculateCollisionDamage(3.99)).toBe(0);
    expect(calculateCollisionDamage(10)).toBe(14);
    expect(calculateCollisionDamage(Number.NaN)).toBe(0);
  });

  it("accepts only saved vehicle heights within suspension travel of the ground pose", () => {
    const groundedY = getGroundedVehicleCenterY(car);

    expect(isVehicleAtGroundedHeight(groundedY, car)).toBe(true);
    expect(isVehicleAtGroundedHeight(groundedY + 0.19, car)).toBe(true);
    expect(isVehicleAtGroundedHeight(groundedY + 0.21, car)).toBe(false);
    expect(isVehicleAtGroundedHeight(Number.NaN, car)).toBe(false);
  });

  it("offers multiple exit candidates and checks world bounds", () => {
    const candidates = getVehicleExitCandidates({ x: 0, y: 1, z: 0 }, 0, car.dimensions.width);
    expect(candidates).toHaveLength(4);
    expect(candidates[0]?.x).toBeGreaterThan(0);
    expect(
      isVehicleExitWithinBounds(candidates[0]!, {
        minX: -10,
        maxX: 10,
        minZ: -10,
        maxZ: 10,
      }),
    ).toBe(true);
    expect(
      isVehicleExitWithinBounds(candidates[0]!, {
        minX: 2,
        maxX: 10,
        minZ: -10,
        maxZ: 10,
      }),
    ).toBe(false);
  });

  it("labels the supported vehicle categories", () => {
    expect(vehicleCategoryLabel("auto-rickshaw")).toBe("Auto-rickshaw");
  });
});
