import { resolve } from "node:path";
import { config as loadDotenv } from "dotenv";
import { Prisma, PrismaClient } from "@prisma/client";
import { defaultMissionCatalog } from "@virtual-bilimora/game-config";
import { missionDefinitionSchema } from "@virtual-bilimora/validation";

loadDotenv({ path: resolve(process.cwd(), "../../.env") });
loadDotenv({ path: resolve(process.cwd(), ".env") });

const prisma = new PrismaClient();

async function main() {
  await prisma.world.upsert({
    where: { slug: "bilimora" },
    update: { name: "Virtual Bilimora", version: "0.1.0" },
    create: {
      slug: "bilimora",
      name: "Virtual Bilimora",
      version: "0.1.0",
    },
  });

  const world = await prisma.world.findUniqueOrThrow({ where: { slug: "bilimora" } });
  await prisma.worldSpawnPoint.upsert({
    where: { id: "bilimora-initial-spawn" },
    update: { worldId: world.id, name: "Bilimora starting point", x: 0, y: 0, z: 0 },
    create: {
      id: "bilimora-initial-spawn",
      worldId: world.id,
      name: "Bilimora starting point",
      x: 0,
      y: 0,
      z: 0,
    },
  });

  for (const candidate of defaultMissionCatalog) {
    const mission = missionDefinitionSchema.parse(candidate);
    await prisma.missionDefinition.upsert({
      where: { id: mission.id },
      update: {
        slug: mission.slug,
        title: mission.title,
        description: mission.description,
        category: mission.category,
        difficulty: mission.difficulty,
        definition: mission as unknown as Prisma.InputJsonValue,
        isActive: true,
      },
      create: {
        id: mission.id,
        slug: mission.slug,
        title: mission.title,
        description: mission.description,
        category: mission.category,
        difficulty: mission.difficulty,
        definition: mission as unknown as Prisma.InputJsonValue,
      },
    });
    await prisma.missionReward.deleteMany({ where: { missionId: mission.id } });
    await prisma.missionReward.createMany({
      data: [
        {
          id: `${mission.id}-experience`,
          missionId: mission.id,
          rewardType: "EXPERIENCE",
          amount: mission.rewards.experience,
        },
        ...mission.rewards.unlockMissionIds.map((missionId) => ({
          id: `${mission.id}-unlock-${missionId}`,
          missionId: mission.id,
          rewardType: "MISSION_UNLOCK" as const,
          amount: 0,
          metadata: { missionId },
        })),
        ...mission.rewards.achievementFlags.map((flag) => ({
          id: `${mission.id}-achievement-${flag}`,
          missionId: mission.id,
          rewardType: "ACHIEVEMENT_FLAG" as const,
          amount: 0,
          metadata: { flag },
        })),
      ],
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
