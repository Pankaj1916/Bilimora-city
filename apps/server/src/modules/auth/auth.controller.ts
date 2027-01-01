import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { apiSuccess } from "../../common/api-response.js";
import { AccessTokenGuard, type AuthenticatedRequest } from "./access-token.guard.js";
import { AuthService } from "./auth.service.js";
import { readCookie } from "./auth-token.js";
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  TokenDto,
} from "./auth.dto.js";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post("register")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: "Create a player account" })
  async register(@Body() body: RegisterDto, @Res({ passthrough: true }) response: Response) {
    return apiSuccess(await this.auth.register(body, response));
  }

  @Post("login")
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    return apiSuccess(await this.auth.login(body.email, body.password, response));
  }

  @Post("logout")
  @HttpCode(200)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return apiSuccess(await this.auth.logout(readCookie(request, "vb_refresh"), response));
  }

  @Post("refresh")
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return apiSuccess(await this.auth.refresh(readCookie(request, "vb_refresh"), response));
  }

  @Get("me")
  @UseGuards(AccessTokenGuard)
  async me(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.auth.getPlayer(request.userId));
  }

  @Post("verify-email")
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async verifyEmail(@Body() body: TokenDto) {
    return apiSuccess(await this.auth.verifyEmail(body.token));
  }

  @Post("verification/resend")
  @HttpCode(200)
  @UseGuards(AccessTokenGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async resendVerification(@Req() request: AuthenticatedRequest) {
    return apiSuccess(await this.auth.resendVerification(request.userId));
  }

  @Post("forgot-password")
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async forgotPassword(@Body() body: ForgotPasswordDto) {
    return apiSuccess(await this.auth.forgotPassword(body.email));
  }

  @Post("reset-password")
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async resetPassword(@Body() body: ResetPasswordDto) {
    return apiSuccess(await this.auth.resetPassword(body.token, body.password));
  }
}
