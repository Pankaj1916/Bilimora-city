CREATE TABLE "World" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL DEFAULT '0.1.0',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "World_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WorldSpawnPoint" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "z" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WorldSpawnPoint_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "World_slug_key" ON "World"("slug");
CREATE INDEX "World_name_idx" ON "World"("name");
CREATE INDEX "WorldSpawnPoint_worldId_idx" ON "WorldSpawnPoint"("worldId");
ALTER TABLE "WorldSpawnPoint"
ADD CONSTRAINT "WorldSpawnPoint_worldId_fkey"
FOREIGN KEY ("worldId") REFERENCES "World"("id") ON DELETE CASCADE ON UPDATE CASCADE;
