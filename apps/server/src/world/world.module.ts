import { Module } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { WorldController } from "./world.controller.js";
import { WorldService } from "./world.service.js";

@Module({
  controllers: [WorldController],
  providers: [WorldService, PrismaService],
})
export class WorldModule {}
