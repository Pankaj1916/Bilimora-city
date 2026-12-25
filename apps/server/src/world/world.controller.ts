import { Controller, Get, Inject } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { apiSuccess } from "../common/api-response.js";
import { WorldService } from "./world.service.js";

@ApiTags("world")
@Controller("world")
export class WorldController {
  constructor(@Inject(WorldService) private readonly worldService: WorldService) {}

  @Get("config")
  @ApiOperation({ summary: "Get the initial world configuration" })
  async getConfig() {
    return apiSuccess(await this.worldService.getConfig());
  }
}
