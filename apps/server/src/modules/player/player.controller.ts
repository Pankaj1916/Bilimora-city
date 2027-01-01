import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { diskStorage } from "multer";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { BadRequestException } from "@nestjs/common";
import { apiSuccess } from "../../common/api-response.js";
import { environment } from "../../config/environment.js";
import { AccessTokenGuard, type AuthenticatedRequest } from "../auth/access-token.guard.js";
import { PlayerService } from "./player.service.js";
import { SaveGameStateDto, UpdateProfileDto, UpdateSettingsDto } from "./player.dto.js";

const avatarStorage = resolve(process.cwd(), environment.AVATAR_STORAGE_DIR);

@ApiTags("player")
@Controller("player")
@UseGuards(AccessTokenGuard)
export class PlayerController {
  constructor(@Inject(PlayerService) private readonly player: PlayerService) {}

  @Get("me")
  async me(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.player.getMe(request.userId));
  }

  @Get("profile")
  async profile(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.player.getProfile(request.userId));
  }

  @Patch("profile")
  async updateProfile(@Req() request: AuthenticatedRequest, @Body() body: UpdateProfileDto) {
    return apiSuccess(await this.player.updateProfile(request.userId, body));
  }

  @Post("avatar")
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(
    FileInterceptor("avatar", {
      storage: diskStorage({
        destination: (_request, _file, callback) => {
          void mkdir(avatarStorage, { recursive: true }).then(
            () => callback(null, avatarStorage),
            (error: Error) => callback(error, avatarStorage),
          );
        },
        filename: (_request, _file, callback) => callback(null, `${randomUUID()}.upload`),
      }),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
      fileFilter: (_request, file, callback) => {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)) {
          callback(new BadRequestException("Avatar must be a PNG, JPEG or WebP image"), false);
          return;
        }
        callback(null, true);
      },
    }),
  )
  @ApiOperation({ summary: "Upload a validated player avatar" })
  async uploadAvatar(
    @Req() request: AuthenticatedRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException("Avatar file is required");
    let savedPath: string | undefined;
    try {
      const bytes = await readFile(file.path);
      const extension = detectImageExtension(bytes);
      if (!extension) throw new BadRequestException("Avatar content is not a supported image");
      const targetName = `${randomUUID()}.${extension}`;
      const targetPath = resolve(avatarStorage, targetName);
      await rename(file.path, targetPath);
      savedPath = targetPath;
      const avatarUrl = `${new URL(environment.API_BASE_URL).origin}/uploads/avatars/${targetName}`;
      const profile = await this.player.updateAvatar(request.userId, avatarUrl);
      return apiSuccess(profile);
    } catch (error) {
      await unlink(savedPath ?? file.path).catch(() => undefined);
      throw error;
    }
  }

  @Get("game-state")
  async gameState(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.player.getGameState(request.userId));
  }

  @Put("game-state")
  async saveGameState(@Req() request: AuthenticatedRequest, @Body() body: SaveGameStateDto) {
    return apiSuccess(await this.player.saveGameState(request.userId, body));
  }

  @Get("settings")
  async settings(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.player.getSettings(request.userId));
  }

  @Patch("settings")
  async updateSettings(@Req() request: AuthenticatedRequest, @Body() body: UpdateSettingsDto) {
    return apiSuccess(await this.player.updateSettings(request.userId, body));
  }
}

export function detectImageExtension(bytes: Buffer): "png" | "jpg" | "webp" | null {
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return "png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpg";
  }
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}
