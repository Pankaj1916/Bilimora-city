import { Module } from "@nestjs/common";
import { AccessTokenGuard } from "../auth/access-token.guard.js";
import { PrismaService } from "../../database/prisma.service.js";
import { MissionController } from "./mission.controller.js";
import { MissionService } from "./mission.service.js";

@Module({
  controllers: [MissionController],
  providers: [MissionService, PrismaService, AccessTokenGuard],
})
export class MissionModule {}
