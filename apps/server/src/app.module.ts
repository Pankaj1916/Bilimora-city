import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { HealthModule } from "./health/health.module.js";
import { WorldModule } from "./world/world.module.js";
import { MapModule } from "./map/map.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { PlayerModule } from "./modules/player/player.module.js";
import { VehicleModule } from "./modules/vehicle/vehicle.module.js";
import { MissionModule } from "./modules/mission/mission.module.js";

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    HealthModule,
    WorldModule,
    MapModule,
    AuthModule,
    PlayerModule,
    VehicleModule,
    MissionModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
