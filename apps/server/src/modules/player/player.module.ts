import { Module } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import { AccessTokenGuard } from "../auth/access-token.guard.js";
import { PlayerController } from "./player.controller.js";
import { PlayerService } from "./player.service.js";

@Module({
  controllers: [PlayerController],
  providers: [PlayerService, PrismaService, AccessTokenGuard],
})
export class PlayerModule {}
