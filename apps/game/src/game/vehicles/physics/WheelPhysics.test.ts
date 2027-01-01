import { describe, expect, it } from "vitest";
import { calculateWheelSuspensionForce } from "./WheelPhysics";

describe("raycast wheel suspension", () => {
  it("supports the configured vehicle mass across four compressed wheels", () => {
    const sprungMass = 1_000 / 4;
    const perWheelForce = calculateWheelSuspensionForce(0.2, 0, sprungMass);

    expect(perWheelForce * 4).toBeCloseTo(1_000 * 9.81);
  });

  it("applies no spring force without wheel compression and caps excessive impact force", () => {
    const sprungMass = 250;

    expect(calculateWheelSuspensionForce(0, 0, sprungMass)).toBe(0);
    expect(calculateWheelSuspensionForce(-0.1, 0, sprungMass)).toBe(0);
    expect(calculateWheelSuspensionForce(1, -3, sprungMass)).toBeLessThanOrEqual(
      sprungMass * 9.81 * 1.5,
    );
  });

  it("rejects invalid physical inputs", () => {
    expect(() => calculateWheelSuspensionForce(0.1, 0, 0)).toThrow(RangeError);
  });
});
