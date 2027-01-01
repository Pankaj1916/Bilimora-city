import { describe, expect, it, vi } from "vitest";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { WorldService } from "./world.service.js";

describe("WorldService", () => {
  it("uses the seeded world and initial spawn when available", async () => {
    const prisma = {
      world: {
        findUnique: vi.fn().mockResolvedValue({
          slug: "bilimora",
          name: "Virtual Bilimora",
          version: "0.1.0",
          spawnPoints: [{ x: 3, y: 0, z: -4 }],
        }),
      },
    };
    const result = await new WorldService(prisma as never).getConfig();
    expect(result.worldName).toBe("Virtual Bilimora");
    expect(result.initialSpawnPosition).toEqual({ x: 3, y: 0, z: -4 });
    expect(prisma.world.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: "bilimora" } }),
    );
  });

  it("serves only allowlisted interaction metadata and mapped landmarks", () => {
    const service = new WorldService({} as never);
    const interactions = service.getInteractions();
    expect(interactions.length).toBeGreaterThan(0);
    expect(service.getInteraction("bilimora-junction")).toMatchObject({
      id: "bilimora-junction",
      source: "OpenStreetMap",
    });
    expect(service.getLandmark("bilimora-junction")).toMatchObject({
      id: "bilimora-junction",
      source: "OpenStreetMap",
    });
  });

  it("rejects malformed identifiers and unknown interactions", () => {
    const service = new WorldService({} as never);
    expect(() => service.getInteraction("../unknown")).toThrow(BadRequestException);
    expect(() => service.getInteraction("not-in-catalog")).toThrow(NotFoundException);
    expect(() => service.getLandmark("world-guide")).toThrow(NotFoundException);
  });
});
