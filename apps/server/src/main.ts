import "reflect-metadata";
import { json, urlencoded } from "express";
import helmet from "helmet";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import express from "express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { ValidationPipe } from "@nestjs/common";
import { environment } from "./config/environment.js";
import { HttpExceptionFilter } from "./common/http-exception.filter.js";
import { JsonLogger } from "./common/json-logger.js";
import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, new ExpressAdapter(), {
    bodyParser: false,
    bufferLogs: true,
  });
  app.useLogger(new JsonLogger());
  app.enableShutdownHooks();
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableCors({
    origin: environment.corsOrigins,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Protection"],
    credentials: true,
  });
  const contentSecurityPolicy = helmet.contentSecurityPolicy.getDefaultDirectives();
  contentSecurityPolicy["img-src"] = ["'self'", "data:", ...environment.corsOrigins];
  app.use(helmet({ contentSecurityPolicy: { directives: contentSecurityPolicy } }));
  app.use(json({ limit: "1mb" }));
  app.use(urlencoded({ extended: false, limit: "1mb" }));
  await mkdir(resolve(process.cwd(), environment.AVATAR_STORAGE_DIR), { recursive: true });
  app.use(
    "/uploads/avatars",
    express.static(resolve(process.cwd(), environment.AVATAR_STORAGE_DIR), {
      dotfiles: "deny",
      index: false,
      maxAge: "7d",
      setHeaders: (response) => {
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      },
    }),
  );
  app.use(
    (
      request: import("express").Request,
      response: import("express").Response,
      next: () => void,
    ) => {
      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
        const origin = request.get("origin");
        if (origin && !environment.corsOrigins.includes(origin)) {
          response.status(403).json({
            success: false,
            error: { code: "FORBIDDEN", message: "Origin is not allowed" },
          });
          return;
        }
      }
      next();
    },
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle("Virtual Bilimora API")
    .setDescription("Virtual Bilimora world, authentication and player API")
    .setVersion("0.1.0")
    .build();
  SwaggerModule.setup("api/docs", app, SwaggerModule.createDocument(app, swaggerConfig));

  await app.listen(environment.SERVER_PORT, "0.0.0.0");
}

bootstrap().catch((error: unknown) => {
  process.stderr.write(
    `${JSON.stringify({
      level: "fatal",
      message: error instanceof Error ? error.message : "API startup failed",
      timestamp: new Date().toISOString(),
    })}\n`,
  );
  process.exitCode = 1;
});
