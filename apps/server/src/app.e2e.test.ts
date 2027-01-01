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

  it("protects player endpoints when no valid access cookie is present", async () => {
    await request(app.getHttpServer()).get("/api/v1/player/profile").expect(401);
    await request(app.getHttpServer()).get("/api/v1/player/game-state").expect(401);
    await request(app.getHttpServer()).get("/api/v1/player/vehicles").expect(401);
  });

  it("serves the vehicle catalog while protecting player vehicle state", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/vehicles").expect(200);
    expect(response.body.data).toHaveLength(4);
    expect(response.body.data.map((vehicle: { category: string }) => vehicle.category)).toEqual(
      expect.arrayContaining(["car", "motorcycle", "auto-rickshaw"]),
    );
    await request(app.getHttpServer())
      .get("/api/v1/player/vehicles/bilimora-auto-01/state")
      .expect(401);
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

  it("serves static map configuration, metadata, and geographic bounds", async () => {
    const [config, metadata, bounds] = await Promise.all([
      request(app.getHttpServer()).get("/api/v1/world/map/config").expect(200),
      request(app.getHttpServer()).get("/api/v1/world/map/metadata").expect(200),
      request(app.getHttpServer()).get("/api/v1/world/map/bounds").expect(200),
    ]);

    expect(config.body.data).toEqual(
      expect.objectContaining({
        worldId: "bilimora",
        coordinateSystem: "local-tangent-plane-east-north-meters",
        assetUrl: "/maps/bilimora-central.geojson",
      }),
    );
    expect(metadata.body.data).toEqual(
      expect.objectContaining({
        source: "OpenStreetMap",
        license: "ODbL-1.0",
        featureCounts: expect.objectContaining({ roads: 724, buildings: 45 }),
        buildingAttributes: expect.objectContaining({ osmHeights: 0, estimatedHeights: 45 }),
      }),
    );
    expect(bounds.body.data).toEqual(
      expect.objectContaining({
        geographicBounds: config.body.data.geographicBounds,
        worldBounds: config.body.data.worldBounds,
      }),
    );
  });
});
