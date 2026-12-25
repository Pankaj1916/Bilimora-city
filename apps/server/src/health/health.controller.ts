import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { apiSuccess } from "../common/api-response.js";

@ApiTags("health")
@Controller("health")
export class HealthController {
  @Get()
  @ApiOperation({ summary: "Check API health" })
  getHealth() {
    const timestamp = new Date().toISOString();
    return {
      ...apiSuccess({
        status: "ok",
        applicationName: "Virtual Bilimora API",
        timestamp,
        version: "0.1.0",
      }),
      timestamp,
    };
  }
}
