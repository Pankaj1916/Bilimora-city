import { describe, expect, it } from "vitest";
import { worldConfigSchema, worldSpawnPointSchema } from "./index.js";

const validWorld = {
  worldId: "bilimora",
  worldName: "Virtual Bilimora",
  version: "0.1.0",
  coordinateSystem: "right-handed-y-up",
  initialSpawnPosition: { x: 0, y: 0, z: 0 },
  environmentConfiguration: {
    timeOfDay: "morning",
    ambientLightIntensity: 0.6,
    sunlightIntensity: 1.2,
    fogNear: 100,
    fogFar: 1500,
    groundColor: "#78916b",
    skyColor: "#b9d9ee",
  },
};

describe("world validation", () => {
  it("accepts a complete world configuration", () => {
    expect(worldConfigSchema.safeParse(validWorld).success).toBe(true);
  });

  it("rejects a world with an invalid position", () => {
    expect(
      worldConfigSchema.safeParse({
        ...validWorld,
        initialSpawnPosition: { x: Number.NaN, y: 0, z: 0 },
      }).success,
    ).toBe(false);
  });

  it("rejects spawn positions containing non-finite coordinates", () => {
    expect(
      worldSpawnPointSchema.safeParse({
        id: "spawn",
        worldId: "bilimora",
        name: "Entry",
        position: { x: 0, y: 0, z: Number.POSITIVE_INFINITY },
      }).success,
    ).toBe(false);
  });
});
