import { describe, expect, it } from "vitest";
import type { ApiResponse, WorldConfig, WorldSpawnPoint } from "./index.js";

describe("shared contracts", () => {
  it("supports the public world and API response shapes", () => {
    const world: WorldConfig = {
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
    const response: ApiResponse<WorldConfig> = {
      success: true,
      data: world,
      timestamp: new Date().toISOString(),
    };
    const spawn: WorldSpawnPoint = {
      id: "spawn",
      worldId: "bilimora",
      name: "Town entrance",
      position: world.initialSpawnPosition,
    };
    expect(response.data?.worldName).toBe(spawn.worldId === "bilimora" ? "Virtual Bilimora" : "");
  });
});
