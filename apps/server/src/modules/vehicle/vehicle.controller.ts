import { Controller, Get, Inject, Param } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { apiSuccess } from "../../common/api-response.js";
import { VehicleService } from "./vehicle.service.js";

@ApiTags("vehicles")
@Controller("vehicles")
export class VehicleController {
  constructor(@Inject(VehicleService) private readonly vehicles: VehicleService) {}

  @Get()
  @ApiOperation({ summary: "List supported vehicles" })
  getVehicles() {
    return apiSuccess(this.vehicles.getVehicles());
  }

  @Get(":id")
  @ApiOperation({ summary: "Get supported vehicle metadata" })
  getVehicle(@Param("id") id: string) {
    return apiSuccess(this.vehicles.getVehicle(id));
  }
}
