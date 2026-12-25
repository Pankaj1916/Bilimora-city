import "reflect-metadata";
import { json, urlencoded } from "express";
import helmet from "helmet";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { NestFactory } from "@nestjs/core";
import { environment } from "./config/environment.js";
import { HttpExceptionFilter } from "./common/http-exception.filter.js";
import { JsonLogger } from "./common/json-logger.js";
import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false, bufferLogs: true });
  app.useLogger(new JsonLogger());
  app.enableShutdownHooks();
  app.setGlobalPrefix("api/v1");
  app.use(helmet());
  app.use(json({ limit: "1mb" }));
  app.use(urlencoded({ extended: false, limit: "1mb" }));
  app.enableCors({
    origin: environment.corsOrigins,
    methods: ["GET", "HEAD", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
  });
  app.useGlobalFilters(new HttpExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle("Virtual Bilimora API")
    .setDescription("Phase 1 world foundation API")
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
