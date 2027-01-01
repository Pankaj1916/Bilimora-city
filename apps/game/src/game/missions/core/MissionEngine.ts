import type {
  MissionDefinition,
  MissionObjectiveDefinition,
  MissionObjectiveProgress,
} from "@virtual-bilimora/shared-types";

export function getActiveObjective(
  mission: MissionDefinition,
  progress: MissionObjectiveProgress[],
): MissionObjectiveDefinition | undefined {
  const activeId = progress.find(({ status }) => status === "active")?.objectiveId;
  return mission.objectives.find(({ id }) => id === activeId);
}

export function distanceToObjective(
  objective: MissionObjectiveDefinition,
  position: { x: number; z: number },
): number | null {
  if (!("location" in objective)) return null;
  return Math.hypot(position.x - objective.location.x, position.z - objective.location.z);
}
