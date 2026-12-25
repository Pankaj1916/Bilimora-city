import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppModule } from "./app.module.js";
import { PrismaService } from "./database/prisma.service.js";

describe("API endpoints", () => {
  let app: INestApplication;
  const prisma = {
    world: {
      findUnique: vi.fn().mockResolvedValue({
        slug: "bilimora",
        name: "Virtual Bilimora",
        version: "0.1.0",
        spawnPoints: [{ x: 0, y: 0, z: 0 }],
      }),
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    await app.init();
  });

  afterAll(async () => app.close());

  it("serves the health contract", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/health").expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual(
      expect.objectContaining({ status: "ok", applicationName: "Virtual Bilimora API" }),
    );
  });

  it("serves the initial world configuration contract", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/world/config").expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual(
      expect.objectContaining({
        worldId: "bilimora",
        worldName: "Virtual Bilimora",
        coordinateSystem: "right-handed-y-up",
        initialSpawnPosition: { x: 0, y: 0, z: 0 },
      }),
    );
  });
});
