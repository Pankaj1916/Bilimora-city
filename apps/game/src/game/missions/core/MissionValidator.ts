import { missionDefinitionSchema } from "@virtual-bilimora/validation";
import type { MissionDefinition, MissionGameplayEvent } from "@virtual-bilimora/shared-types";

export function validateMissionDefinition(value: unknown): MissionDefinition {
  return missionDefinitionSchema.parse(value);
}

export function validateMissionEvent(value: MissionGameplayEvent): boolean {
  return (
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.eventId) &&
    value.objectiveId.length > 0 &&
    value.objectiveId.length <= 64
  );
}
