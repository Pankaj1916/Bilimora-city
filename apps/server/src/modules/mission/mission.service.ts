import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { MissionRewardType, MissionStatus, Prisma } from "@prisma/client";
import {
  defaultBilimoraMapConfig,
  defaultVehicleCatalog,
  experienceToNextLevel,
  levelForExperience,
} from "@virtual-bilimora/game-config";
import type {
  MissionDefinition,
  MissionGameplayEvent,
  MissionListItem,
  MissionObjectiveDefinition,
  MissionObjectiveProgress,
  MissionStatus as PublicMissionStatus,
  PlayerMission as PublicPlayerMission,
  PlayerProgression,
} from "@virtual-bilimora/shared-types";
import { missionDefinitionSchema } from "@virtual-bilimora/validation";
import { PrismaService } from "../../database/prisma.service.js";
import { MissionProgressEventDto } from "./mission.dto.js";

type ProgressRecord = { objectives: MissionObjectiveProgress[] };

const publicStatus: Record<MissionStatus, PublicMissionStatus> = {
  AVAILABLE: "available",
  LOCKED: "locked",
  ACTIVE: "active",
  COMPLETED: "completed",
  FAILED: "failed",
  ABANDONED: "abandoned",
};

const eventForObjective: Partial<Record<MissionObjectiveDefinition["type"], string>> = {
  "reach-location": "reach-location",
  "interact-with-object": "interact",
  "inspect-landmark": "inspect",
  "enter-building": "enter-building",
  "collect-item": "collect-item",
  "deliver-item": "deliver-item",
  "enter-vehicle": "enter-vehicle",
  "reach-vehicle-checkpoint": "vehicle-checkpoint",
};

@Injectable()
export class MissionService {
  constructor(private readonly prisma: PrismaService) {}

  async listMissions(userId: string): Promise<MissionListItem[]> {
    const [definitions, attempts, progression] = await Promise.all([
      this.prisma.missionDefinition.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.playerMission.findMany({
        where: { userId },
        orderBy: [{ acceptedAt: "desc" }, { attempt: "desc" }],
        include: { mission: true },
      }),
      this.getProgression(userId),
    ]);
    const latestByMission = new Map<string, (typeof attempts)[number]>();
    for (const attempt of attempts) {
      if (!latestByMission.has(attempt.missionId)) latestByMission.set(attempt.missionId, attempt);
    }
    const completedIds = new Set(
      attempts
        .filter((attempt) => attempt.status === "COMPLETED")
        .map((attempt) => attempt.missionId),
    );
    return definitions.map((record) => {
      const definition = parseDefinition(record.definition);
      const latest = latestByMission.get(record.id);
      const hasPrerequisites = requiredMissionIds(definition).every((id) => completedIds.has(id));
      const canUnlock = hasPrerequisites && definition.minimumPlayerLevel <= progression.level;
      const status: PublicMissionStatus = latest
        ? publicStatus[latest.status]
        : canUnlock
          ? "available"
          : "locked";
      return {
        mission: definition,
        status: status === "abandoned" ? (canUnlock ? "available" : "locked") : status,
        currentAttempt: latest ? this.toPlayerMission(latest, definition) : null,
      };
    });
  }

  async getMission(userId: string, missionId: string) {
    const [definition, missions] = await Promise.all([
      this.findDefinition(missionId),
      this.listMissions(userId),
    ]);
    const item = missions.find(({ mission }) => mission.id === definition.id);
    if (!item) throw new NotFoundException("Mission not found");
    return item;
  }

  async getPlayerMissions(userId: string): Promise<PublicPlayerMission[]> {
    const records = await this.prisma.playerMission.findMany({
      where: { userId },
      include: { mission: true },
      orderBy: [{ tracked: "desc" }, { updatedAt: "desc" }],
    });
    return records.map((record) =>
      this.toPlayerMission(record, parseDefinition(record.mission.definition)),
    );
  }

  async getPlayerMission(userId: string, missionId: string): Promise<PublicPlayerMission> {
    const record = await this.prisma.playerMission.findFirst({
      where: { userId, missionId },
      include: { mission: true },
      orderBy: { attempt: "desc" },
    });
    if (!record) throw new NotFoundException("Player mission not found");
    return this.toPlayerMission(record, parseDefinition(record.mission.definition));
  }

  async getProgression(userId: string): Promise<PlayerProgression> {
    const [state, completedMissionCount] = await Promise.all([
      this.prisma.playerGameState.findFirst({
        where: { userId, world: { slug: defaultBilimoraMapConfig.worldId } },
        select: { experience: true, playerLevel: true },
      }),
      this.prisma.playerMission.count({ where: { userId, status: "COMPLETED" } }),
    ]);
    const experience = state?.experience ?? 0;
    return {
      experience,
      level: state?.playerLevel ?? levelForExperience(experience),
      experienceToNextLevel: experienceToNextLevel(experience),
      completedMissionCount,
    };
  }

  async acceptMission(userId: string, missionId: string): Promise<PublicPlayerMission> {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const definitionRecord = await transaction.missionDefinition.findFirst({
            where: { id: missionId, isActive: true },
          });
          if (!definitionRecord) throw new NotFoundException("Mission not found");
          const definition = parseDefinition(definitionRecord.definition);
          const latest = await transaction.playerMission.findFirst({
            where: { userId, missionId },
            orderBy: { attempt: "desc" },
          });
          if (latest?.status === "ACTIVE") {
            throw new ConflictException("Mission is already active");
          }
          if (latest?.status === "COMPLETED" && !definition.repeatable) {
            throw new ConflictException("This mission can only be completed once");
          }
          const requiredIds = requiredMissionIds(definition);
          const prerequisites = requiredIds.length
            ? await transaction.playerMission.findMany({
                where: {
                  userId,
                  missionId: { in: requiredIds },
                  status: "COMPLETED",
                },
                select: { missionId: true },
              })
            : [];
          const completedIds = new Set(prerequisites.map(({ missionId: id }) => id));
          if (!requiredIds.every((id) => completedIds.has(id))) {
            throw new ConflictException("Complete the required missions first");
          }
          const state = await transaction.playerGameState.findFirst({
            where: { userId, world: { slug: defaultBilimoraMapConfig.worldId } },
            select: { playerLevel: true },
          });
          if ((state?.playerLevel ?? 1) < definition.minimumPlayerLevel) {
            throw new ConflictException("Player level is too low for this mission");
          }
          await transaction.playerMission.updateMany({
            where: { userId, status: "ACTIVE", tracked: true },
            data: { tracked: false },
          });
          const progress = createInitialProgress(definition, completedIds);
          const created = await transaction.playerMission.create({
            data: {
              userId,
              missionId,
              attempt: (latest?.attempt ?? 0) + 1,
              status: "ACTIVE",
              tracked: true,
              progress: progress as unknown as Prisma.InputJsonValue,
            },
            include: { mission: true },
          });
          return this.toPlayerMission(created, definition);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaUniqueConflict(error)) {
        throw new ConflictException("Mission was accepted in another request");
      }
      throw error;
    }
  }

  async trackMission(userId: string, missionId: string): Promise<PublicPlayerMission> {
    return this.prisma.$transaction(
      async (transaction) => {
        const target = await transaction.playerMission.findFirst({
          where: { userId, missionId, status: "ACTIVE" },
          include: { mission: true },
          orderBy: { attempt: "desc" },
        });
        if (!target) throw new NotFoundException("Active player mission not found");
        await transaction.playerMission.updateMany({
          where: { userId, status: "ACTIVE", tracked: true },
          data: { tracked: false },
        });
        const changed = await transaction.playerMission.updateMany({
          where: { id: target.id, userId, status: "ACTIVE" },
          data: { tracked: true },
        });
        if (changed.count !== 1) throw new ConflictException("Mission is no longer active");
        const updated = await transaction.playerMission.findUniqueOrThrow({
          where: { id: target.id },
          include: { mission: true },
        });
        return this.toPlayerMission(updated, parseDefinition(updated.mission.definition));
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async abandonMission(userId: string, missionId: string): Promise<PublicPlayerMission> {
    return this.prisma.$transaction(
      async (transaction) => {
        const record = await transaction.playerMission.findFirst({
          where: { userId, missionId, status: "ACTIVE" },
          include: { mission: true },
          orderBy: { attempt: "desc" },
        });
        if (!record) throw new NotFoundException("Active player mission not found");
        const definition = parseDefinition(record.mission.definition);
        if (!definition.abandonable) {
          throw new ConflictException("This mission cannot be abandoned");
        }
        const changed = await transaction.playerMission.updateMany({
          where: { id: record.id, userId, status: "ACTIVE" },
          data: { status: "ABANDONED", tracked: false },
        });
        if (changed.count !== 1) throw new ConflictException("Mission is no longer active");
        const updated = await transaction.playerMission.findUniqueOrThrow({
          where: { id: record.id },
          include: { mission: true },
        });
        return this.toPlayerMission(updated, definition);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async applyGameplayEvent(
    userId: string,
    missionId: string,
    event: MissionProgressEventDto,
  ): Promise<{ mission: PublicPlayerMission; readyToComplete: boolean; duplicate: boolean }> {
    const mission = await this.getPlayerMission(userId, missionId);
    if (mission.status !== "active") throw new ConflictException("Mission is not active");
    const seenEvent = await this.prisma.playerMissionEvent.findUnique({
      where: {
        playerMissionId_eventId: { playerMissionId: mission.id, eventId: event.eventId },
      },
    });
    if (seenEvent) {
      return {
        mission,
        readyToComplete: mission.objectives.every(({ status }) => status === "completed"),
        duplicate: true,
      };
    }
    const objective = mission.mission.objectives.find(
      ({ id }) =>
        mission.objectives.find((progress) => progress.objectiveId === id)?.status === "active",
    );
    if (!objective || !matchesExpectedEvent(objective, event)) {
      throw new BadRequestException("Gameplay event does not satisfy the active objective");
    }
    await this.validateGameplayEvent(userId, objective, event);

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const record = await transaction.playerMission.findFirst({
            where: { id: mission.id, userId, status: "ACTIVE" },
            include: { mission: true },
          });
          if (!record) throw new ConflictException("Mission is no longer active");
          const duplicate = await transaction.playerMissionEvent.findUnique({
            where: {
              playerMissionId_eventId: { playerMissionId: record.id, eventId: event.eventId },
            },
          });
          if (duplicate) {
            const progress = parseProgress(record.progress, mission.mission);
            return {
              mission: this.toPlayerMission(record, mission.mission, progress),
              readyToComplete: progress.objectives.every(({ status }) => status === "completed"),
              duplicate: true,
            };
          }
          const progress = parseProgress(record.progress, mission.mission);
          const current = progress.objectives.find(
            ({ objectiveId }) => objectiveId === objective.id,
          );
          if (!current || current.status !== "active") {
            throw new ConflictException("Objective is no longer active");
          }
          current.currentProgress = Math.min(current.requiredProgress, current.currentProgress + 1);
          if (current.currentProgress >= current.requiredProgress) {
            current.status = "completed";
            const next = progress.objectives.find(({ status }) => status === "pending");
            if (next) next.status = "active";
          }
          await transaction.playerMissionEvent.create({
            data: {
              userId,
              playerMissionId: record.id,
              eventId: event.eventId,
              objectiveId: objective.id,
              eventType: event.eventType,
            },
          });
          const updated = await transaction.playerMission.update({
            where: { id: record.id },
            data: { progress: progress as unknown as Prisma.InputJsonValue },
            include: { mission: true },
          });
          return {
            mission: this.toPlayerMission(updated, mission.mission, progress),
            readyToComplete: progress.objectives.every(({ status }) => status === "completed"),
            duplicate: false,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaUniqueConflict(error)) {
        const latest = await this.getPlayerMission(userId, missionId);
        return {
          mission: latest,
          readyToComplete: latest.objectives.every(({ status }) => status === "completed"),
          duplicate: true,
        };
      }
      throw error;
    }
  }

  async completeMission(
    userId: string,
    missionId: string,
  ): Promise<{
    mission: PublicPlayerMission;
    progression: PlayerProgression;
    rewards: Array<{ type: string; amount: number; metadata: unknown }>;
  }> {
    return this.prisma.$transaction(
      async (transaction) => {
        const record = await transaction.playerMission.findFirst({
          where: { userId, missionId, status: "ACTIVE" },
          include: { mission: { include: { rewards: true } } },
          orderBy: { attempt: "desc" },
        });
        if (!record) throw new NotFoundException("Active player mission not found");
        const definition = parseDefinition(record.mission.definition);
        const progress = parseProgress(record.progress, definition);
        if (!progress.objectives.every(({ status }) => status === "completed")) {
          throw new ConflictException("Complete every mission objective before claiming rewards");
        }
        const rewards = record.mission.rewards;
        if (
          rewards.some(
            (reward) =>
              !Number.isInteger(reward.amount) || reward.amount < 0 || reward.amount > 100_000,
          )
        ) {
          throw new InternalServerErrorException("Mission reward configuration is invalid");
        }
        const changed = await transaction.playerMission.updateMany({
          where: { id: record.id, userId, status: "ACTIVE" },
          data: { status: "COMPLETED", completedAt: new Date(), tracked: false },
        });
        if (changed.count !== 1) throw new ConflictException("Mission has already been completed");

        const world = await transaction.world.findUnique({
          where: { slug: defaultBilimoraMapConfig.worldId },
          select: { id: true },
        });
        if (!world) throw new BadRequestException("The requested world is unavailable");
        const experienceReward = rewards
          .filter((reward) => reward.rewardType === MissionRewardType.EXPERIENCE)
          .reduce((total, reward) => total + reward.amount, 0);
        for (const reward of rewards) {
          await transaction.playerReward.create({
            data: {
              userId,
              missionId,
              playerMissionId: record.id,
              rewardType: reward.rewardType,
              amount: reward.amount,
              metadata: reward.metadata ?? Prisma.JsonNull,
            },
          });
        }
        const progressionState = await transaction.playerGameState.upsert({
          where: { userId_worldId: { userId, worldId: world.id } },
          create: {
            userId,
            worldId: world.id,
            positionX: 0,
            positionY: 1,
            positionZ: 0,
            experience: experienceReward,
            playerLevel: levelForExperience(experienceReward),
          },
          update: { experience: { increment: experienceReward } },
        });
        await transaction.playerGameState.update({
          where: { userId_worldId: { userId, worldId: world.id } },
          data: { playerLevel: levelForExperience(progressionState.experience) },
        });
        const completed = await transaction.playerMission.findUniqueOrThrow({
          where: { id: record.id },
          include: { mission: true },
        });
        await this.completeMissionDependencyObjectives(transaction, userId, missionId);
        const progression = await this.getProgressionUsing(transaction, userId);
        return {
          mission: this.toPlayerMission(completed, definition, progress),
          progression,
          rewards: rewards.map((reward) => ({
            type: reward.rewardType.toLowerCase(),
            amount: reward.amount,
            metadata: reward.metadata,
          })),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async findDefinition(missionId: string) {
    const record = await this.prisma.missionDefinition.findFirst({
      where: { id: missionId, isActive: true },
    });
    if (!record) throw new NotFoundException("Mission not found");
    return parseDefinition(record.definition);
  }

  private async validateGameplayEvent(
    userId: string,
    objective: MissionObjectiveDefinition,
    event: MissionProgressEventDto,
  ) {
    if (objective.type === "complete-mission") {
      const completed = await this.prisma.playerMission.findFirst({
        where: { userId, missionId: objective.missionId, status: "COMPLETED" },
      });
      if (!completed) throw new ConflictException("The prerequisite mission is not complete");
      return;
    }
    if (objective.type === "enter-vehicle") {
      const candidates = await this.prisma.playerVehicleState.findMany({
        where: { userId, world: { slug: defaultBilimoraMapConfig.worldId } },
        select: { vehicleId: true, positionX: true, positionY: true, positionZ: true },
      });
      const player = await this.getSavedPlayerPosition(userId);
      const vehicle = candidates.find(({ vehicleId, positionX, positionZ }) => {
        const config = defaultVehicleCatalog.find((item) => item.id === vehicleId);
        return (
          vehicleId === event.vehicleId &&
          config &&
          (!objective.requiredVehicleCategory ||
            config.category === objective.requiredVehicleCategory) &&
          horizontalDistance(player, { x: positionX, z: positionZ }) <= 15
        );
      });
      if (!vehicle)
        throw new ConflictException("Enter a saved nearby vehicle of the required type");
      return;
    }
    if (!("location" in objective) || event.targetId !== objective.targetId) {
      throw new BadRequestException("Gameplay event target does not match the objective");
    }
    if (objective.type === "reach-vehicle-checkpoint") {
      if (!event.vehicleId || !defaultVehicleCatalog.some(({ id }) => id === event.vehicleId)) {
        throw new BadRequestException("A configured vehicle is required for this checkpoint");
      }
      const vehicle = await this.prisma.playerVehicleState.findFirst({
        where: {
          userId,
          vehicleId: event.vehicleId,
          world: { slug: defaultBilimoraMapConfig.worldId },
        },
        select: { positionX: true, positionY: true, positionZ: true },
      });
      if (
        !vehicle ||
        horizontalDistance(objective.location, { x: vehicle.positionX, z: vehicle.positionZ }) >
          objective.radius
      ) {
        throw new ConflictException("The vehicle has not reached the configured checkpoint");
      }
      return;
    }
    const position = await this.getSavedPlayerPosition(userId);
    if (horizontalDistance(position, objective.location) > objective.radius) {
      throw new ConflictException("The player is not near the configured objective location");
    }
  }

  private async getSavedPlayerPosition(userId: string) {
    const state = await this.prisma.playerGameState.findFirst({
      where: { userId, world: { slug: defaultBilimoraMapConfig.worldId } },
      select: { positionX: true, positionY: true, positionZ: true },
    });
    if (!state) throw new ConflictException("Save your current world position before progressing");
    const bounds = defaultBilimoraMapConfig.worldBounds;
    if (
      state.positionX < bounds.minX ||
      state.positionX > bounds.maxX ||
      state.positionZ < bounds.minZ ||
      state.positionZ > bounds.maxZ ||
      state.positionY < 0.2 ||
      state.positionY > 25
    ) {
      throw new ConflictException("The saved player position is invalid");
    }
    return { x: state.positionX, z: state.positionZ };
  }

  private async getProgressionUsing(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<PlayerProgression> {
    const [state, completedMissionCount] = await Promise.all([
      transaction.playerGameState.findFirst({
        where: { userId, world: { slug: defaultBilimoraMapConfig.worldId } },
        select: { experience: true, playerLevel: true },
      }),
      transaction.playerMission.count({ where: { userId, status: "COMPLETED" } }),
    ]);
    const experience = state?.experience ?? 0;
    return {
      experience,
      level: state?.playerLevel ?? levelForExperience(experience),
      experienceToNextLevel: experienceToNextLevel(experience),
      completedMissionCount,
    };
  }

  private async completeMissionDependencyObjectives(
    transaction: Prisma.TransactionClient,
    userId: string,
    completedMissionId: string,
  ) {
    const active = await transaction.playerMission.findMany({
      where: { userId, status: "ACTIVE" },
      include: { mission: true },
    });
    for (const record of active) {
      const definition = parseDefinition(record.mission.definition);
      const progress = parseProgress(record.progress, definition);
      let changed = false;
      for (const objective of definition.objectives) {
        if (objective.type !== "complete-mission" || objective.missionId !== completedMissionId) {
          continue;
        }
        const objectiveProgress = progress.objectives.find(
          ({ objectiveId }) => objectiveId === objective.id,
        );
        if (!objectiveProgress || objectiveProgress.status === "completed") continue;
        objectiveProgress.status = "completed";
        objectiveProgress.currentProgress = objectiveProgress.requiredProgress;
        changed = true;
        if (!progress.objectives.some(({ status }) => status === "active")) {
          const next = progress.objectives.find(({ status }) => status === "pending");
          if (next) next.status = "active";
        }
      }
      if (changed) {
        await transaction.playerMission.update({
          where: { id: record.id },
          data: { progress: progress as unknown as Prisma.InputJsonValue },
        });
      }
    }
  }

  private toPlayerMission(
    record: {
      id: string;
      status: MissionStatus;
      progress: Prisma.JsonValue;
      tracked: boolean;
      attempt: number;
      acceptedAt: Date;
      completedAt: Date | null;
    },
    definition: MissionDefinition,
    parsedProgress = parseProgress(record.progress, definition),
  ): PublicPlayerMission {
    return {
      id: record.id,
      mission: definition,
      status: publicStatus[record.status],
      objectives: parsedProgress.objectives,
      tracked: record.tracked,
      attempt: record.attempt,
      acceptedAt: record.acceptedAt.toISOString(),
      completedAt: record.completedAt?.toISOString() ?? null,
    };
  }
}

function parseDefinition(value: unknown): MissionDefinition {
  const result = missionDefinitionSchema.safeParse(value);
  if (!result.success) {
    throw new InternalServerErrorException("A configured mission definition is invalid");
  }
  const bounds = defaultBilimoraMapConfig.worldBounds;
  for (const objective of result.data.objectives) {
    if (
      "location" in objective &&
      (objective.location.x < bounds.minX ||
        objective.location.x > bounds.maxX ||
        objective.location.z < bounds.minZ ||
        objective.location.z > bounds.maxZ)
    ) {
      throw new InternalServerErrorException("A mission objective is outside the Bilimora map");
    }
  }
  return result.data;
}

function parseProgress(value: Prisma.JsonValue, mission: MissionDefinition): ProgressRecord {
  if (
    typeof value !== "object" ||
    value === null ||
    !("objectives" in value) ||
    !Array.isArray(value.objectives)
  ) {
    throw new InternalServerErrorException("Saved mission progress is invalid");
  }
  const progress = value.objectives as unknown as MissionObjectiveProgress[];
  if (
    progress.length !== mission.objectives.length ||
    mission.objectives.some(
      ({ id, requiredProgress }, index) =>
        progress[index]?.objectiveId !== id ||
        progress[index]?.requiredProgress !== requiredProgress ||
        !["pending", "active", "completed", "failed"].includes(progress[index]?.status ?? "") ||
        !Number.isInteger(progress[index]?.currentProgress) ||
        (progress[index]?.currentProgress ?? -1) < 0 ||
        (progress[index]?.currentProgress ?? Infinity) > requiredProgress,
    )
  ) {
    throw new InternalServerErrorException("Saved mission progress does not match its definition");
  }
  return { objectives: progress.map((item) => ({ ...item })) };
}

function createInitialProgress(
  mission: MissionDefinition,
  completedMissionIds: Set<string>,
): ProgressRecord {
  const objectives = mission.objectives.map((objective) => ({
    objectiveId: objective.id,
    status:
      objective.type === "complete-mission" && completedMissionIds.has(objective.missionId)
        ? "completed"
        : "pending",
    currentProgress:
      objective.type === "complete-mission" && completedMissionIds.has(objective.missionId)
        ? objective.requiredProgress
        : 0,
    requiredProgress: objective.requiredProgress,
  }));
  if (!objectives.some(({ status }) => status === "active")) {
    const firstPending = objectives.find(({ status }) => status === "pending");
    if (firstPending) firstPending.status = "active";
  }
  return { objectives: objectives as MissionObjectiveProgress[] };
}

function matchesExpectedEvent(
  objective: MissionObjectiveDefinition,
  event: MissionGameplayEvent,
): boolean {
  const expected = eventForObjective[objective.type];
  return (
    event.eventType === expected &&
    event.objectiveId === objective.id &&
    (!("itemId" in objective) || event.itemId === objective.itemId) &&
    (!("targetId" in objective) || event.targetId === objective.targetId)
  );
}

function horizontalDistance(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function requiredMissionIds(mission: MissionDefinition): string[] {
  return [
    ...new Set([
      ...mission.prerequisites,
      ...mission.objectives.flatMap((objective) =>
        objective.type === "complete-mission" ? [objective.missionId] : [],
      ),
    ]),
  ];
}

function isPrismaUniqueConflict(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
