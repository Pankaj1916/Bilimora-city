import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { PrismaService } from "../../database/prisma.service.js";
import { readAccessToken, readCookie } from "./auth-token.js";

export interface AuthenticatedRequest extends Request {
  userId: string;
}

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readCookie(request, "vb_access");
    const claims = token ? readAccessToken(token) : null;
    if (!claims) throw new UnauthorizedException("Authentication required");
    const session = await this.prisma.refreshSession.findUnique({
      where: { id: claims.sid },
      select: { userId: true, expiresAt: true, revokedAt: true },
    });
    if (
      !session ||
      session.userId !== claims.sub ||
      session.revokedAt ||
      session.expiresAt <= new Date()
    ) {
      throw new UnauthorizedException("Session expired or revoked");
    }
    request.userId = claims.sub;
    return true;
  }
}
