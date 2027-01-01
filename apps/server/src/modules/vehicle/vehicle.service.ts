import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { defaultBilimoraMapConfig, defaultVehicleCatalog } from "@virtual-bilimora/game-config";
import { vehicleCatalogSchema } from "@virtual-bilimora/validation";
import { PrismaService } from "../../database/prisma.service.js";
import type { SavePlayerVehicleStateDto } from "./vehicle.dto.js";

@Injectable()
export class VehicleService {
  private readonly vehicles = vehicleCatalogSchema.parse(defaultVehicleCatalog);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  getVehicles() {
    return this.vehicles;
  }

  getVehicle(id: string) {
    this.validateVehicleId(id);
    const vehicle = this.vehicles.find((candidate) => candidate.id === id);
    if (!vehicle) throw new NotFoundException("Vehicle not found");
    return vehicle;
  }

  async getPlayerVehicles(userId: string) {
    const states = await this.prisma.playerVehicleState.findMany({
      where: { userId, world: { slug: defaultBilimoraMapConfig.worldId } },
      include: { world: { select: { slug: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return states.map((state) => this.toPublicState(state));
  }

  async getPlayerVehicleState(userId: string, vehicleId: string) {
    const vehicle = this.getVehicle(vehicleId);
    const world = await this.prisma.world.findUnique({
      where: { slug: vehicle.worldId },
      select: { id: true },
    });
    if (!world) throw new BadRequestException("The requested world is unavailable");
    const state = await this.prisma.playerVehicleState.findUnique({
      where: {
        userId_worldId_vehicleId: { userId, worldId: world.id, vehicleId },
      },
      include: { world: { select: { slug: true } } },
    });
    return state ? this.toPublicState(state) : null;
  }

  async savePlayerVehicleState(
    userId: string,
    vehicleId: string,
    input: SavePlayerVehicleStateDto,
  ) {
    const vehicle = this.getVehicle(vehicleId);
    const bounds = defaultBilimoraMapConfig.worldBounds;
    if (
      input.worldId !== vehicle.worldId ||
      !Number.isFinite(input.x) ||
      !Number.isFinite(input.y) ||
      !Number.isFinite(input.z) ||
      !Number.isFinite(input.rotationY) ||
      input.x < bounds.minX ||
      input.x > bounds.maxX ||
      input.z < bounds.minZ ||
      input.z > bounds.maxZ ||
      input.y < 0.2 ||
      input.y > 25 ||
      input.rotationY < -6.284 ||
      input.rotationY > 6.284 ||
      !Number.isInteger(input.health) ||
      input.health < 0 ||
      input.health > vehicle.health
    ) {
      throw new BadRequestException("Vehicle state is outside the playable Bilimora world");
    }

    const world = await this.prisma.world.findUnique({
      where: { slug: vehicle.worldId },
      select: { id: true },
    });
    if (!world) throw new BadRequestException("The requested world is unavailable");

    const state = await this.prisma.playerVehicleState.upsert({
      where: {
        userId_worldId_vehicleId: { userId, worldId: world.id, vehicleId },
      },
      create: {
        userId,
        worldId: world.id,
        vehicleId,
        positionX: input.x,
        positionY: input.y,
        positionZ: input.z,
        rotationY: input.rotationY,
        health: input.health,
      },
      update: {
        positionX: input.x,
        positionY: input.y,
        positionZ: input.z,
        rotationY: input.rotationY,
        health: input.health,
      },
      include: { world: { select: { slug: true } } },
    });
    return this.toPublicState(state);
  }

  private validateVehicleId(id: string) {
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) {
      throw new BadRequestException("Invalid vehicle identifier");
    }
  }

  private toPublicState(state: {
    vehicleId: string;
    world: { slug: string };
    positionX: number;
    positionY: number;
    positionZ: number;
    rotationY: number;
    health: number;
    updatedAt: Date;
  }) {
    return {
      vehicleId: state.vehicleId,
      worldId: state.world.slug,
      position: { x: state.positionX, y: state.positionY, z: state.positionZ },
      rotationY: state.rotationY,
      health: state.health,
      updatedAt: state.updatedAt,
    };
  }
}
