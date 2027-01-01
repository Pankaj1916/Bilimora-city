import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { EmailTokenPurpose } from "@prisma/client";
import argon2 from "argon2";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { environment } from "../../config/environment.js";
import { PrismaService } from "../../database/prisma.service.js";
import { createAccessToken } from "./auth-token.js";

const ACCESS_COOKIE = "vb_access";
const REFRESH_COOKIE = "vb_refresh";
const REFRESH_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly mailer =
    environment.SMTP_HOST && environment.SMTP_USER && environment.SMTP_PASSWORD
      ? nodemailer.createTransport({
          host: environment.SMTP_HOST,
          port: environment.SMTP_PORT,
          secure: environment.SMTP_PORT === 465,
          auth: { user: environment.SMTP_USER, pass: environment.SMTP_PASSWORD },
        })
      : null;

  constructor(private readonly prisma: PrismaService) {}

  cookieOptions(maxAge: number, path = "/api/v1") {
    return {
      httpOnly: true,
      secure: environment.NODE_ENV === "production",
      sameSite: "lax" as const,
      path,
      maxAge,
    };
  }

  clearCookies(response: { clearCookie(name: string, options: object): unknown }) {
    response.clearCookie(ACCESS_COOKIE, this.cookieOptions(0));
    response.clearCookie(REFRESH_COOKIE, this.cookieOptions(0, "/api/v1/auth"));
  }

  async register(
    input: { username: string; email: string; password: string },
    response: CookieResponse,
  ) {
    const username = input.username.toLowerCase();
    const email = input.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          username,
          passwordHash,
          profile: { create: { displayName: input.username } },
          settings: { create: {} },
        },
        select: { id: true },
      });
      const emailVerificationEmailSent = await this.createEmailToken(
        user.id,
        email,
        EmailTokenPurpose.VERIFY_EMAIL,
      );
      await this.startSession(user.id, response);
      return { user: await this.getPlayer(user.id), emailVerificationEmailSent };
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new ConflictException("Email or username is already in use");
      }
      throw error;
    }
  }

  async login(email: string, password: string, response: CookieResponse) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException("Invalid email or password");
    }
    await this.startSession(user.id, response);
    return { user: await this.getPlayer(user.id) };
  }

  async refresh(refreshCookie: string | null, response: CookieResponse) {
    if (!refreshCookie) throw new UnauthorizedException("Refresh session is missing");
    const [sessionId, secret, extra] = refreshCookie.split(".");
    if (!sessionId || !secret || extra)
      throw new UnauthorizedException("Refresh session is invalid");
    const existing = await this.prisma.refreshSession.findUnique({ where: { id: sessionId } });
    if (
      !existing ||
      existing.revokedAt ||
      existing.expiresAt <= new Date() ||
      existing.tokenHash !== sha256(secret)
    ) {
      throw new UnauthorizedException("Refresh session expired or revoked");
    }
    const newSessionId = randomUUID();
    const newSecret = randomBytes(32).toString("base64url");
    const now = new Date();
    await this.prisma.$transaction(async (transaction) => {
      const revoked = await transaction.refreshSession.updateMany({
        where: {
          id: sessionId,
          tokenHash: sha256(secret),
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { revokedAt: now },
      });
      if (revoked.count !== 1) throw new UnauthorizedException("Refresh session was already used");
      await transaction.refreshSession.create({
        data: {
          id: newSessionId,
          userId: existing.userId,
          tokenHash: sha256(newSecret),
          expiresAt: new Date(now.getTime() + REFRESH_LIFETIME_MS),
        },
      });
    });
    this.setCookies(response, existing.userId, newSessionId, newSecret);
    return { user: await this.getPlayer(existing.userId) };
  }

  async logout(refreshCookie: string | null, response: CookieResponse) {
    try {
      if (refreshCookie) {
        const [sessionId, secret, extra] = refreshCookie.split(".");
        if (sessionId && secret && !extra) {
          await this.prisma.refreshSession.updateMany({
            where: { id: sessionId, tokenHash: sha256(secret), revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      }
    } finally {
      this.clearCookies(response);
    }
    return { loggedOut: true };
  }

  async getPlayer(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        emailVerified: true,
        createdAt: true,
        profile: true,
      },
    });
  }

  async verifyEmail(token: string) {
    const record = await this.findEmailToken(token, EmailTokenPurpose.VERIFY_EMAIL);
    await this.prisma.$transaction(async (transaction) => {
      const consumed = await transaction.emailToken.updateMany({
        where: {
          id: record.id,
          purpose: EmailTokenPurpose.VERIFY_EMAIL,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) throw new BadRequestException("Invalid or expired token");
      await transaction.user.update({
        where: { id: record.userId },
        data: { emailVerified: true },
      });
    });
    return { verified: true };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (user) await this.createEmailToken(user.id, user.email, EmailTokenPurpose.RESET_PASSWORD);
    return {
      message: "If an account matches that email, password reset instructions will be sent.",
    };
  }

  async resendVerification(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true, emailVerified: true },
    });
    if (user.emailVerified) return { sent: true };
    await this.prisma.emailToken.updateMany({
      where: { userId, purpose: EmailTokenPurpose.VERIFY_EMAIL, usedAt: null },
      data: { usedAt: new Date() },
    });
    const sent = await this.createEmailToken(userId, user.email, EmailTokenPurpose.VERIFY_EMAIL);
    return { sent };
  }

  async resetPassword(token: string, password: string) {
    const record = await this.findEmailToken(token, EmailTokenPurpose.RESET_PASSWORD);
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await this.prisma.$transaction(async (transaction) => {
      const consumed = await transaction.emailToken.updateMany({
        where: {
          id: record.id,
          purpose: EmailTokenPurpose.RESET_PASSWORD,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) throw new BadRequestException("Invalid or expired token");
      await transaction.user.update({ where: { id: record.userId }, data: { passwordHash } });
      await transaction.refreshSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    return { passwordReset: true };
  }

  private async startSession(userId: string, response: CookieResponse) {
    const sessionId = randomUUID();
    const secret = randomBytes(32).toString("base64url");
    await this.prisma.refreshSession.create({
      data: {
        id: sessionId,
        userId,
        tokenHash: sha256(secret),
        expiresAt: new Date(Date.now() + REFRESH_LIFETIME_MS),
      },
    });
    this.setCookies(response, userId, sessionId, secret);
  }

  private setCookies(response: CookieResponse, userId: string, sessionId: string, secret: string) {
    response.cookie(ACCESS_COOKIE, createAccessToken(userId, sessionId), {
      ...this.cookieOptions(10 * 60 * 1000),
    });
    response.cookie(REFRESH_COOKIE, `${sessionId}.${secret}`, {
      ...this.cookieOptions(REFRESH_LIFETIME_MS, "/api/v1/auth"),
    });
  }

  private async createEmailToken(
    userId: string,
    email: string,
    purpose: EmailTokenPurpose,
  ): Promise<boolean> {
    const token = randomBytes(32).toString("base64url");
    await this.prisma.emailToken.create({
      data: {
        userId,
        tokenHash: sha256(token),
        purpose,
        expiresAt: new Date(
          Date.now() + (purpose === EmailTokenPurpose.VERIFY_EMAIL ? 24 : 1) * 60 * 60 * 1000,
        ),
      },
    });
    if (!this.mailer) {
      if (environment.NODE_ENV === "production") throw new Error("SMTP delivery is not configured");
      this.logger.warn(
        "SMTP is not configured; email verification/reset messages are not deliverable",
      );
      return false;
    }
    const action = purpose === EmailTokenPurpose.VERIFY_EMAIL ? "verify-email" : "reset-password";
    const clientOrigin = environment.corsOrigins[0];
    if (!clientOrigin) throw new Error("GAME_CLIENT_ORIGIN must contain at least one origin");
    const url = new URL("/", clientOrigin);
    url.searchParams.set(action === "verify-email" ? "verifyEmail" : "resetPassword", token);
    try {
      await this.mailer.sendMail({
        from: environment.SMTP_FROM,
        to: email,
        subject:
          purpose === EmailTokenPurpose.VERIFY_EMAIL
            ? "Verify your Virtual Bilimora account"
            : "Reset your Virtual Bilimora password",
        text: `Continue securely: ${url.toString()}\nThis link expires in ${purpose === EmailTokenPurpose.VERIFY_EMAIL ? "24 hours" : "1 hour"}.`,
      });
      return true;
    } catch {
      this.logger.error(
        "Transactional email delivery failed; retry the action after checking SMTP configuration",
      );
      return false;
    }
  }

  private async findEmailToken(token: string, purpose: EmailTokenPurpose) {
    if (token.length > 128) throw new BadRequestException("Invalid or expired token");
    const record = await this.prisma.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!record || record.purpose !== purpose || record.usedAt || record.expiresAt <= new Date()) {
      throw new BadRequestException("Invalid or expired token");
    }
    return record;
  }
}

interface CookieResponse {
  cookie(name: string, value: string, options: object): unknown;
  clearCookie(name: string, options: object): unknown;
}
