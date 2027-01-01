CREATE TABLE "PlayerVehicleState" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "vehicleId" VARCHAR(64) NOT NULL,
    "positionX" DOUBLE PRECISION NOT NULL,
    "positionY" DOUBLE PRECISION NOT NULL,
    "positionZ" DOUBLE PRECISION NOT NULL,
    "rotationY" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "health" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayerVehicleState_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlayerVehicleState_userId_worldId_vehicleId_key"
ON "PlayerVehicleState"("userId", "worldId", "vehicleId");

CREATE INDEX "PlayerVehicleState_worldId_vehicleId_idx"
ON "PlayerVehicleState"("worldId", "vehicleId");

ALTER TABLE "PlayerVehicleState"
ADD CONSTRAINT "PlayerVehicleState_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PlayerVehicleState"
ADD CONSTRAINT "PlayerVehicleState_worldId_fkey"
FOREIGN KEY ("worldId") REFERENCES "World"("id") ON DELETE CASCADE ON UPDATE CASCADE;
