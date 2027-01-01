import type { PrismaService } from "../../database/prisma.service.js";
import { defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import { describe, expect, it, vi } from "vitest";
import { PlayerService } from "./player.service.js";

describe("PlayerService", () => {
  it("rejects positions outside the configured Bilimora bounds before database writes", async () => {
    const save = vi.fn();
    const prisma = {
      world: { findUnique: vi.fn() },
      playerGameState: { upsert: save },
    } as unknown as PrismaService;
    const service = new PlayerService(prisma);
    await expect(
      service.saveGameState("player-a", {
        worldId: "bilimora",
        x: defaultBilimoraMapConfig.worldBounds.maxX + 1,
        y: 1,
        z: 0,
        rotationY: 0,
      }),
    ).rejects.toThrow("outside the playable Bilimora world");
    expect(save).not.toHaveBeenCalled();
  });

  it("persists only the authenticated user and returns the world slug", async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: "world-db-id" });
    const upsert = vi.fn().mockResolvedValue({
      id: "save-id",
      world: { slug: "bilimora", name: "Virtual Bilimora" },
      positionX: 10,
      positionY: 1.2,
      positionZ: -8,
      rotationY: 1.4,
      playerLevel: 1,
      experience: 0,
      health: 100,
      createdAt: new Date("2026-12-26T00:00:00Z"),
      updatedAt: new Date("2026-12-26T01:00:00Z"),
    });
    const prisma = {
      world: { findUnique },
      playerGameState: { upsert },
    } as unknown as PrismaService;
    const service = new PlayerService(prisma);
    const result = await service.saveGameState("trusted-user-id", {
      worldId: "bilimora",
      x: 10,
      y: 1.2,
      z: -8,
      rotationY: 1.4,
    });

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_worldId: { userId: "trusted-user-id", worldId: "world-db-id" } },
        create: expect.objectContaining({ userId: "trusted-user-id", worldId: "world-db-id" }),
      }),
    );
    expect(result).toMatchObject({
      worldId: "bilimora",
      position: { x: 10, y: 1.2, z: -8 },
      rotationY: 1.4,
    });
  });

  it("recovers invalid persisted coordinates to a safe spawn", async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: "save-id",
      world: { slug: "bilimora", name: "Virtual Bilimora" },
      positionX: 100_000,
      positionY: 1,
      positionZ: 0,
      rotationY: 0,
      playerLevel: 1,
      experience: 0,
      health: 100,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const service = new PlayerService({
      playerGameState: { findFirst },
    } as unknown as PrismaService);
    await expect(service.getGameState("player-a")).resolves.toMatchObject({
      recovered: true,
      position: { x: 0, y: 1, z: 0 },
      rotationY: 0,
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "player-a", world: { slug: "bilimora" } } }),
    );
  });

  it("keeps profile queries scoped to the authenticated user id", async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: "player-a", profile: { bio: "" } });
    const service = new PlayerService({
      user: { findUniqueOrThrow },
    } as unknown as PrismaService);
    await service.getProfile("player-a");
    expect(findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "player-a" } }),
    );
  });
});
