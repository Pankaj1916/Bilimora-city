import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { VehicleService } from "./vehicle.service.js";

function createPrisma() {
  return {
    world: { findUnique: vi.fn().mockResolvedValue({ id: "world-row" }) },
    playerVehicleState: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn().mockImplementation(async ({ create }) => ({
        ...create,
        world: { slug: "bilimora" },
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      })),
    },
  };
}

describe("VehicleService", () => {
  it("returns the configured allowlist and rejects unknown or malformed IDs", () => {
    const service = new VehicleService(createPrisma() as never);
    expect(service.getVehicles()).toHaveLength(4);
    expect(service.getVehicle("bilimora-auto-01").category).toBe("auto-rickshaw");
    expect(() => service.getVehicle("../unknown")).toThrow(BadRequestException);
    expect(() => service.getVehicle("not-in-catalog")).toThrow(NotFoundException);
  });

  it("scopes saved vehicle lists to the authenticated player", async () => {
    const prisma = createPrisma();
    const service = new VehicleService(prisma as never);

    await service.getPlayerVehicles("player-1");

    expect(prisma.playerVehicleState.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "player-1", world: { slug: "bilimora" } },
      }),
    );
  });

  it("persists only finite in-world state for an allowlisted vehicle", async () => {
    const prisma = createPrisma();
    const service = new VehicleService(prisma as never);
    const input = {
      worldId: "bilimora",
      x: 12,
      y: 0.8,
      z: -20,
      rotationY: 0.4,
      health: 74,
    };

    const saved = await service.savePlayerVehicleState("player-1", "bilimora-hatchback-01", input);
    expect(saved).toMatchObject({
      vehicleId: "bilimora-hatchback-01",
      worldId: "bilimora",
      position: { x: 12, y: 0.8, z: -20 },
      health: 74,
    });
    expect(prisma.playerVehicleState.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId_worldId_vehicleId: {
            userId: "player-1",
            worldId: "world-row",
            vehicleId: "bilimora-hatchback-01",
          },
        },
      }),
    );
  });

  it("rejects out-of-bounds, wrong-world, and invalid-health writes", async () => {
    const service = new VehicleService(createPrisma() as never);
    const input = {
      worldId: "bilimora",
      x: 10_000,
      y: 1,
      z: 0,
      rotationY: 0,
      health: 100,
    };
    await expect(
      service.savePlayerVehicleState("player-1", "bilimora-hatchback-01", input),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.savePlayerVehicleState("player-1", "bilimora-hatchback-01", {
        ...input,
        x: 0,
        worldId: "other-world",
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.savePlayerVehicleState("player-1", "bilimora-hatchback-01", {
        ...input,
        x: 0,
        health: 101,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
