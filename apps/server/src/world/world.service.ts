import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { defaultInteractionCatalog, defaultWorldConfig } from "@virtual-bilimora/game-config";
import { worldConfigSchema, worldInteractionCatalogSchema } from "@virtual-bilimora/validation";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class WorldService {
  private readonly logger = new Logger(WorldService.name);
  private readonly interactions = worldInteractionCatalogSchema.parse(defaultInteractionCatalog);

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

  getInteractions() {
    return this.interactions;
  }

  getInteraction(id: string) {
    this.validateInteractionId(id);
    const interaction = this.interactions.find((candidate) => candidate.id === id);
    if (!interaction) throw new NotFoundException("World interaction not found");
    return interaction;
  }

  getLandmark(id: string) {
    this.validateInteractionId(id);
    const landmark = this.interactions.find(
      (candidate) => candidate.id === id && candidate.source === "OpenStreetMap",
    );
    if (!landmark) throw new NotFoundException("Mapped landmark not found");
    return landmark;
  }

  private validateInteractionId(id: string) {
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) {
      throw new BadRequestException("Invalid interaction identifier");
    }
  }
}
