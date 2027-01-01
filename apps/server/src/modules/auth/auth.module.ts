import { Module } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { AccessTokenGuard } from "./access-token.guard.js";

@Module({
  controllers: [AuthController],
  providers: [AuthService, AccessTokenGuard, PrismaService],
  exports: [AccessTokenGuard],
})
export class AuthModule {}
