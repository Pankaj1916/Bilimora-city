import { Module } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import { AccessTokenGuard } from "../auth/access-token.guard.js";
import { PlayerVehicleController } from "./player-vehicle.controller.js";
import { VehicleController } from "./vehicle.controller.js";
import { VehicleService } from "./vehicle.service.js";

@Module({
  controllers: [VehicleController, PlayerVehicleController],
  providers: [VehicleService, PrismaService, AccessTokenGuard],
})
export class VehicleModule {}
