import type { PrismaService } from "../../database/prisma.service.js";
import { defaultBilimoraMapConfig, defaultMissionCatalog } from "@virtual-bilimora/game-config";
import { describe, expect, it, vi } from "vitest";
import { MissionService } from "./mission.service.js";

const mission = defaultMissionCatalog.find(({ id }) => id === "explore-neighborhood")!;
const record = {
  id: "attempt-one",
  userId: "player-a",
  missionId: mission.id,
  attempt: 1,
  status: "ACTIVE" as const,
  progress: {
    objectives: [
      {
        objectiveId: "visit-junction",
        status: "active",
        currentProgress: 0,
        requiredProgress: 1,
      },
    ],
  },
  tracked: true,
  acceptedAt: new Date("2027-01-01T00:00:00.000Z"),
  completedAt: null,
  updatedAt: new Date("2027-01-01T00:00:00.000Z"),
  mission: { id: mission.id, definition: mission },
};

function createService(transactionOverrides: Record<string, unknown> = {}) {
  const transaction = {
    missionDefinition: { findFirst: vi.fn() },
    playerMission: {
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      count: vi.fn().mockResolvedValue(0),
    },
    playerMissionEvent: { findUnique: vi.fn(), create: vi.fn() },
    playerReward: { create: vi.fn() },
    playerGameState: {
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    world: { findUnique: vi.fn().mockResolvedValue({ id: "world-db-id" }) },
    ...transactionOverrides,
  };
  const prisma = {
    missionDefinition: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn(),
    },
    playerMission: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
    },
    playerMissionEvent: { findUnique: vi.fn() },
    playerVehicleState: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn() },
    playerGameState: { findFirst: vi.fn().mockResolvedValue(null) },
    $transaction: vi.fn((callback: (tx: typeof transaction) => unknown) => callback(transaction)),
  };
  return {
    service: new MissionService(prisma as unknown as PrismaService),
    prisma,
    transaction,
  };
}

describe("MissionService", () => {
  it("lists configured missions with unlock status for the authenticated player", async () => {
    const { service, prisma } = createService();
    prisma.missionDefinition.findMany.mockResolvedValue([
      {
        id: mission.id,
        definition: mission,
        createdAt: new Date(),
      },
    ]);

    await expect(service.listMissions("player-a")).resolves.toMatchObject([
      { mission: { id: mission.id }, status: "available", currentAttempt: null },
    ]);
    expect(prisma.playerMission.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "player-a" } }),
    );
  });

  it("rejects accepting a mission until its prerequisites are complete", async () => {
    const dependent = defaultMissionCatalog.find(({ id }) => id === "inspect-station")!;
    const { service, transaction } = createService();
    transaction.missionDefinition.findFirst.mockResolvedValue({
      id: dependent.id,
      definition: dependent,
    });
    transaction.playerMission.findFirst.mockResolvedValue(null);

    await expect(service.acceptMission("player-a", dependent.id)).rejects.toThrow(
      "Complete the required missions first",
    );
    expect(transaction.playerMission.create).not.toHaveBeenCalled();
  });

  it("rejects a forged interaction target before recording objective progress", async () => {
    const { service, prisma, transaction } = createService();
    prisma.playerMission.findFirst.mockResolvedValue(record);
    prisma.playerMissionEvent.findUnique.mockResolvedValue(null);

    await expect(
      service.applyGameplayEvent("player-a", mission.id, {
        eventId: "29b99870-8c9b-4e77-8f08-6b7453876324",
        objectiveId: "visit-junction",
        eventType: "reach-location",
        targetId: "made-up-landmark",
      }),
    ).rejects.toThrow("Gameplay event does not satisfy the active objective");
    expect(transaction.playerMissionEvent.create).not.toHaveBeenCalled();
  });

  it("rejects an event for the wrong objective or configured item", async () => {
    const delivery = defaultMissionCatalog.find(({ id }) => id === "local-delivery")!;
    const deliveryRecord = {
      ...record,
      missionId: delivery.id,
      mission: { id: delivery.id, definition: delivery },
      progress: {
        objectives: delivery.objectives.map((objective, index) => ({
          objectiveId: objective.id,
          status: index === 0 ? "active" : "pending",
          currentProgress: 0,
          requiredProgress: objective.requiredProgress,
        })),
      },
    };
    const { service, prisma, transaction } = createService();
    prisma.playerMission.findFirst.mockResolvedValue(deliveryRecord);
    prisma.playerMissionEvent.findUnique.mockResolvedValue(null);

    await expect(
      service.applyGameplayEvent("player-a", delivery.id, {
        eventId: "29b99870-8c9b-4e77-8f08-6b7453876324",
        objectiveId: "another-objective",
        eventType: "collect-item",
        targetId: "world-guide",
        itemId: "different-item",
      }),
    ).rejects.toThrow("Gameplay event does not satisfy the active objective");
    expect(transaction.playerMissionEvent.create).not.toHaveBeenCalled();
  });

  it("accepts a location objective only when the saved player position is nearby", async () => {
    const { service, prisma, transaction } = createService();
    prisma.playerMission.findFirst.mockResolvedValue(record);
    prisma.playerMissionEvent.findUnique.mockResolvedValue(null);
    prisma.playerGameState.findFirst.mockResolvedValue({
      positionX: defaultBilimoraMapConfig.worldBounds.maxX - 1,
      positionY: 1,
      positionZ: defaultBilimoraMapConfig.worldBounds.maxZ - 1,
    });

    await expect(
      service.applyGameplayEvent("player-a", mission.id, {
        eventId: "29b99870-8c9b-4e77-8f08-6b7453876324",
        objectiveId: "visit-junction",
        eventType: "reach-location",
        targetId: "bilimora-junction",
      }),
    ).rejects.toThrow("not near the configured objective location");
    expect(transaction.playerMissionEvent.create).not.toHaveBeenCalled();
  });

  it("returns duplicate objective events without progressing again", async () => {
    const { service, prisma, transaction } = createService();
    prisma.playerMission.findFirst.mockResolvedValue(record);
    prisma.playerMissionEvent.findUnique.mockResolvedValue({ id: "event-row" });

    await expect(
      service.applyGameplayEvent("player-a", mission.id, {
        eventId: "29b99870-8c9b-4e77-8f08-6b7453876324",
        objectiveId: "visit-junction",
        eventType: "reach-location",
        targetId: "bilimora-junction",
      }),
    ).resolves.toMatchObject({ duplicate: true, readyToComplete: false });
    expect(transaction.playerMissionEvent.create).not.toHaveBeenCalled();
  });

  it("refuses to complete a mission until its persisted objectives are done", async () => {
    const { service, transaction } = createService();
    transaction.playerMission.findFirst.mockResolvedValue({
      ...record,
      mission: {
        ...record.mission,
        rewards: [{ rewardType: "EXPERIENCE", amount: 50, metadata: null }],
      },
    });

    await expect(service.completeMission("player-a", mission.id)).rejects.toThrow(
      "Complete every mission objective",
    );
    expect(transaction.playerReward.create).not.toHaveBeenCalled();
    expect(transaction.playerMission.updateMany).not.toHaveBeenCalled();
  });

  it("grants database-defined XP once and updates progression in the same transaction", async () => {
    const completedRecord = {
      ...record,
      status: "COMPLETED" as const,
      completedAt: new Date("2027-01-01T00:01:00.000Z"),
      progress: {
        objectives: [
          {
            objectiveId: "visit-junction",
            status: "completed",
            currentProgress: 1,
            requiredProgress: 1,
          },
        ],
      },
    };
    const { service, transaction } = createService();
    transaction.playerMission.findFirst
      .mockResolvedValueOnce({
        ...record,
        progress: completedRecord.progress,
        mission: {
          ...record.mission,
          rewards: [{ rewardType: "EXPERIENCE", amount: 50, metadata: null }],
        },
      })
      .mockResolvedValueOnce(null);
    transaction.playerMission.findMany.mockResolvedValue([]);
    transaction.playerMission.findUniqueOrThrow.mockResolvedValue(completedRecord);
    transaction.playerGameState.upsert.mockResolvedValue({ experience: 140 });
    transaction.playerGameState.findFirst.mockResolvedValue({
      experience: 140,
      playerLevel: 2,
    });
    transaction.playerMission.count.mockResolvedValue(1);

    const result = await service.completeMission("player-a", mission.id);
    expect(result).toMatchObject({
      mission: { status: "completed" },
      progression: { experience: 140, level: 2, completedMissionCount: 1 },
      rewards: [{ type: "experience", amount: 50 }],
    });
    expect(transaction.playerReward.create).toHaveBeenCalledTimes(1);
    expect(transaction.playerGameState.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { experience: { increment: 50 } },
      }),
    );
    expect(transaction.playerGameState.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { playerLevel: 2 } }),
    );
    await expect(service.completeMission("player-a", mission.id)).rejects.toThrow(
      "Active player mission not found",
    );
    expect(transaction.playerReward.create).toHaveBeenCalledTimes(1);
  });
});
