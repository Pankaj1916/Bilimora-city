import { Controller, Get, Inject, Param } from "@nestjs/common";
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

  @Get("interactions")
  @ApiOperation({ summary: "List the allowlisted interaction metadata for Bilimora" })
  getInteractions() {
    return apiSuccess(this.worldService.getInteractions());
  }

  @Get("interactions/:id")
  @ApiOperation({ summary: "Get one allowlisted world interaction" })
  getInteraction(@Param("id") id: string) {
    return apiSuccess(this.worldService.getInteraction(id));
  }

  @Get("landmarks/:id")
  @ApiOperation({ summary: "Get verified metadata for one mapped landmark" })
  getLandmark(@Param("id") id: string) {
    return apiSuccess(this.worldService.getLandmark(id));
  }
}
