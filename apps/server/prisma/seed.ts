import { resolve } from "node:path";
import { config as loadDotenv } from "dotenv";
import { PrismaClient } from "@prisma/client";

loadDotenv({ path: resolve(process.cwd(), "../../.env") });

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
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
