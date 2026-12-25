import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module.js";
import { WorldModule } from "./world/world.module.js";

@Module({
  imports: [HealthModule, WorldModule],
})
export class AppModule {}
