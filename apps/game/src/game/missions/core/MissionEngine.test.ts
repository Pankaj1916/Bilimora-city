import {
  defaultMissionCatalog,
  experienceToNextLevel,
  levelForExperience,
} from "@virtual-bilimora/game-config";
import type { MissionObjectiveProgress } from "@virtual-bilimora/shared-types";
import { missionDefinitionSchema } from "@virtual-bilimora/validation";
import { describe, expect, it } from "vitest";
import { distanceToObjective, getActiveObjective } from "./MissionEngine";
import { MissionRegistry } from "./MissionRegistry";
import { validateMissionEvent } from "./MissionValidator";

describe("mission engine", () => {
  it("validates and registers configured mission definitions without duplicate ids", () => {
    expect(
      defaultMissionCatalog.map((mission) => missionDefinitionSchema.parse(mission)),
    ).toHaveLength(6);
    const registry = new MissionRegistry();
    registry.register(defaultMissionCatalog[0]);
    expect(registry.get("explore-neighborhood")?.title).toBe("Explore the Neighborhood");
    expect(() => registry.register(defaultMissionCatalog[0])).toThrow("already registered");
    expect(registry.list()).toHaveLength(1);
  });

  it("resolves a sequential objective and computes distance to its destination", () => {
    const mission = defaultMissionCatalog.find(({ id }) => id === "first-drive")!;
    const progress: MissionObjectiveProgress[] = [
      { objectiveId: "enter-car", status: "completed", currentProgress: 1, requiredProgress: 1 },
      { objectiveId: "reach-depot", status: "active", currentProgress: 0, requiredProgress: 1 },
    ];
    const objective = getActiveObjective(mission, progress)!;
    expect(objective.id).toBe("reach-depot");
    if (!("location" in objective)) throw new Error("Expected a location objective");
    expect(
      distanceToObjective(objective, {
        x: objective.location.x + 3,
        z: objective.location.z + 4,
      }),
    ).toBeCloseTo(5);
  });

  it("validates deduplicatable gameplay event identifiers", () => {
    expect(
      validateMissionEvent({
        eventId: "29b99870-8c9b-4e77-8f08-6b7453876324",
        objectiveId: "visit-station",
        eventType: "reach-location",
        targetId: "bilimora-junction",
      }),
    ).toBe(true);
    expect(
      validateMissionEvent({
        eventId: "not-a-uuid",
        objectiveId: "visit-station",
        eventType: "reach-location",
      }),
    ).toBe(false);
  });

  it("uses cumulative thresholds for player levels", () => {
    expect(levelForExperience(0)).toBe(1);
    expect(levelForExperience(99)).toBe(1);
    expect(levelForExperience(100)).toBe(2);
    expect(levelForExperience(300)).toBe(3);
    expect(experienceToNextLevel(250)).toBe(50);
  });
});
