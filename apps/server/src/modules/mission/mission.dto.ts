import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";
import type { MissionGameplayEventType } from "@virtual-bilimora/shared-types";

const gameplayEventTypes: MissionGameplayEventType[] = [
  "reach-location",
  "interact",
  "inspect",
  "enter-building",
  "collect-item",
  "deliver-item",
  "enter-vehicle",
  "vehicle-checkpoint",
];

export class MissionProgressEventDto {
  @IsUUID()
  eventId!: string;

  @IsString()
  @MaxLength(64)
  objectiveId!: string;

  @IsIn(gameplayEventTypes)
  eventType!: MissionGameplayEventType;

  @IsOptional()
  @IsString()
  @MaxLength(96)
  targetId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  itemId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  vehicleId?: string;
}
