import { Controller, Get, Inject } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { apiSuccess } from "../common/api-response.js";
import { MapService } from "./map.service.js";

@ApiTags("world map")
@Controller("world/map")
export class MapController {
  constructor(@Inject(MapService) private readonly mapService: MapService) {}

  @Get("config")
  @ApiOperation({ summary: "Get static Bilimora map configuration" })
  getConfig() {
    return apiSuccess(this.mapService.getConfig());
  }

  @Get("metadata")
  @ApiOperation({ summary: "Get the OSM dataset provenance and feature counts" })
  getMetadata() {
    return apiSuccess(this.mapService.getMetadata());
  }

  @Get("bounds")
  @ApiOperation({ summary: "Get the geographic and local playable bounds" })
  getBounds() {
    return apiSuccess(this.mapService.getBounds());
  }
}
