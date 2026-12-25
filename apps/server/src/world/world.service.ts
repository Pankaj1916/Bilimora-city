import { Inject, Injectable, Logger } from "@nestjs/common";
import { defaultWorldConfig } from "@virtual-bilimora/game-config";
import { worldConfigSchema } from "@virtual-bilimora/validation";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class WorldService {
  private readonly logger = new Logger(WorldService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getConfig() {
    const world = await this.prisma.world.findUnique({
      where: { slug: defaultWorldConfig.worldId },
      include: { spawnPoints: { orderBy: { createdAt: "asc" }, take: 1 } },
    });
    const spawn = world?.spawnPoints[0];
    const configuration = {
      ...defaultWorldConfig,
      ...(world ? { worldId: world.slug, worldName: world.name, version: world.version } : {}),
      initialSpawnPosition: spawn
        ? { x: spawn.x, y: spawn.y, z: spawn.z }
        : defaultWorldConfig.initialSpawnPosition,
    };
    const parsed = worldConfigSchema.safeParse(configuration);
    if (!parsed.success) {
      this.logger.error("Stored world configuration does not match the shared contract");
      throw new Error("World configuration is invalid");
    }
    return parsed.data;
  }
}
