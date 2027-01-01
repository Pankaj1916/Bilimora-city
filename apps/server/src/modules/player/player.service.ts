import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import { PrismaService } from "../../database/prisma.service.js";
import type { SaveGameStateDto, UpdateProfileDto, UpdateSettingsDto } from "./player.dto.js";

@Injectable()
export class PlayerService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        emailVerified: true,
        createdAt: true,
        profile: true,
        gameStates: { include: { world: { select: { slug: true, name: true } } } },
      },
    });
    if (!user) throw new NotFoundException("Player not found");
    return user;
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        emailVerified: true,
        createdAt: true,
        profile: true,
      },
    });
    return user;
  }

  async updateProfile(userId: string, input: UpdateProfileDto) {
    if (!Object.keys(input).length)
      throw new BadRequestException("Provide at least one profile field");
    const username = input.username?.toLowerCase();
    if (username && !/^[a-z0-9_]{3,24}$/.test(username)) {
      throw new BadRequestException("Username must be 3–24 letters, numbers or underscores");
    }
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const user = await transaction.user.update({
          where: { id: userId },
          data: username ? { username } : {},
          select: { id: true, email: true, username: true, emailVerified: true, createdAt: true },
        });
        const profile = await transaction.playerProfile.upsert({
          where: { userId },
          create: {
            userId,
            displayName: input.displayName ?? user.username,
            bio: input.bio ?? "",
          },
          update: {
            ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
            ...(input.bio !== undefined ? { bio: input.bio } : {}),
          },
        });
        return { ...user, profile };
      });
    } catch (error) {
      if (isPrismaUniqueConflict(error)) throw new ConflictException("Username is already in use");
      throw error;
    }
  }

  async updateAvatar(userId: string, avatarUrl: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { username: true },
    });
    return this.prisma.playerProfile.upsert({
      where: { userId },
      create: { userId, displayName: user.username, avatarUrl },
      update: { avatarUrl },
    });
  }

  async getGameState(userId: string) {
    const state = await this.prisma.playerGameState.findFirst({
      where: { userId, world: { slug: defaultBilimoraMapConfig.worldId } },
      include: { world: { select: { slug: true, name: true } } },
    });
    if (!state) return null;
    const publicState = toPublicGameState(state);
    if (
      !isSafePosition(
        publicState.position.x,
        publicState.position.y,
        publicState.position.z,
        publicState.rotationY,
      )
    ) {
      return {
        ...publicState,
        position: { x: 0, y: 1, z: 0 },
        rotationY: 0,
        recovered: true,
      };
    }
    return { ...publicState, recovered: false };
  }

  async saveGameState(userId: string, input: SaveGameStateDto) {
    const bounds = defaultBilimoraMapConfig.worldBounds;
    if (
      !isSafePosition(input.x, input.y, input.z, input.rotationY) ||
      input.worldId !== defaultBilimoraMapConfig.worldId ||
      input.x < bounds.minX ||
      input.x > bounds.maxX ||
      input.z < bounds.minZ ||
      input.z > bounds.maxZ
    ) {
      throw new BadRequestException("Position is outside the playable Bilimora world");
    }

    const world = await this.prisma.world.findUnique({ where: { slug: input.worldId } });
    if (!world) throw new BadRequestException("The requested world is unavailable");
    const saved = await this.prisma.playerGameState.upsert({
      where: { userId_worldId: { userId, worldId: world.id } },
      create: {
        userId,
        worldId: world.id,
        positionX: input.x,
        positionY: input.y,
        positionZ: input.z,
        rotationY: input.rotationY,
      },
      update: {
        positionX: input.x,
        positionY: input.y,
        positionZ: input.z,
        rotationY: input.rotationY,
      },
      include: { world: { select: { slug: true, name: true } } },
    });
    return toPublicGameState(saved);
  }

  async getSettings(userId: string) {
    return this.prisma.playerSettings.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  }

  async updateSettings(userId: string, input: UpdateSettingsDto) {
    if (!Object.keys(input).length) throw new BadRequestException("Provide at least one setting");
    return this.prisma.playerSettings.upsert({
      where: { userId },
      create: { userId, ...input },
      update: input,
    });
  }
}

function isSafePosition(x: number, y: number, z: number, rotationY: number): boolean {
  const bounds = defaultBilimoraMapConfig.worldBounds;
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(z) &&
    Number.isFinite(rotationY) &&
    x >= bounds.minX &&
    x <= bounds.maxX &&
    z >= bounds.minZ &&
    z <= bounds.maxZ &&
    y >= 0.4 &&
    y <= 25 &&
    rotationY >= -6.284 &&
    rotationY <= 6.284
  );
}

function isPrismaUniqueConflict(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function toPublicGameState(state: {
  id: string;
  world: { slug: string; name: string };
  positionX: number;
  positionY: number;
  positionZ: number;
  rotationY: number;
  playerLevel: number;
  experience: number;
  health: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: state.id,
    worldId: state.world.slug,
    worldName: state.world.name,
    position: { x: state.positionX, y: state.positionY, z: state.positionZ },
    rotationY: state.rotationY,
    playerLevel: state.playerLevel,
    experience: state.experience,
    health: state.health,
    createdAt: state.createdAt,
    savedAt: state.updatedAt,
  };
}
