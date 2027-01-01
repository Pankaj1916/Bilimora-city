import { Body, Controller, Get, Inject, Param, Put, Req, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { apiSuccess } from "../../common/api-response.js";
import { AccessTokenGuard, type AuthenticatedRequest } from "../auth/access-token.guard.js";
import { SavePlayerVehicleStateDto } from "./vehicle.dto.js";
import { VehicleService } from "./vehicle.service.js";

@ApiTags("player vehicles")
@Controller("player/vehicles")
@UseGuards(AccessTokenGuard)
export class PlayerVehicleController {
  constructor(@Inject(VehicleService) private readonly vehicles: VehicleService) {}

  @Get()
  @ApiOperation({ summary: "List the authenticated player's saved vehicle states" })
  async getPlayerVehicles(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.vehicles.getPlayerVehicles(request.userId));
  }

  @Get(":id/state")
  @ApiOperation({ summary: "Get a saved state for an available vehicle" })
  async getVehicleState(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return apiSuccess(await this.vehicles.getPlayerVehicleState(request.userId, id));
  }

  @Put(":id/state")
  @ApiOperation({ summary: "Save the authenticated player's vehicle state" })
  async saveVehicleState(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: SavePlayerVehicleStateDto,
  ) {
    return apiSuccess(await this.vehicles.savePlayerVehicleState(request.userId, id, body));
  }
}
