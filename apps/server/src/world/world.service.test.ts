import { describe, expect, it, vi } from "vitest";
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
});
