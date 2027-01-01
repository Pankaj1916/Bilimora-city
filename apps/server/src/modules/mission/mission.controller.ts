import { Body, Controller, Get, Inject, Param, Post, Req, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { apiSuccess } from "../../common/api-response.js";
import { AccessTokenGuard, type AuthenticatedRequest } from "../auth/access-token.guard.js";
import { MissionProgressEventDto } from "./mission.dto.js";
import { MissionService } from "./mission.service.js";

@ApiTags("missions")
@Controller()
@UseGuards(AccessTokenGuard)
export class MissionController {
  constructor(@Inject(MissionService) private readonly missions: MissionService) {}

  @Get("missions")
  @ApiOperation({ summary: "List missions and the authenticated player's unlock status" })
  async list(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.missions.listMissions(request.userId));
  }

  @Get("missions/:id")
  @ApiOperation({ summary: "Get a mission definition and player status" })
  async detail(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return apiSuccess(await this.missions.getMission(request.userId, id));
  }

  @Get("player/missions")
  async playerMissions(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.missions.getPlayerMissions(request.userId));
  }

  @Get("player/missions/:id")
  async playerMission(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return apiSuccess(await this.missions.getPlayerMission(request.userId, id));
  }

  @Get("player/progression")
  async progression(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.missions.getProgression(request.userId));
  }

  @Post("player/missions/:id/accept")
  async accept(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return apiSuccess(await this.missions.acceptMission(request.userId, id));
  }

  @Post("player/missions/:id/abandon")
  async abandon(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return apiSuccess(await this.missions.abandonMission(request.userId, id));
  }

  @Post("player/missions/:id/track")
  async track(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return apiSuccess(await this.missions.trackMission(request.userId, id));
  }

  @Post("player/missions/:id/events")
  @ApiOperation({ summary: "Submit a deduplicated event for server-side objective validation" })
  async progress(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: MissionProgressEventDto,
  ) {
    return apiSuccess(await this.missions.applyGameplayEvent(request.userId, id, body));
  }

  @Post("player/missions/:id/complete")
  @ApiOperation({ summary: "Complete an objective-verified mission and grant its rewards" })
  async complete(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return apiSuccess(await this.missions.completeMission(request.userId, id));
  }
}
