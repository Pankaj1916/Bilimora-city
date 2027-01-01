CREATE TYPE "MissionStatus" AS ENUM ('AVAILABLE', 'LOCKED', 'ACTIVE', 'COMPLETED', 'FAILED', 'ABANDONED');
CREATE TYPE "MissionRewardType" AS ENUM ('EXPERIENCE', 'MISSION_UNLOCK', 'ACHIEVEMENT_FLAG');

CREATE TABLE "MissionDefinition" (
    "id" VARCHAR(64) NOT NULL,
    "slug" VARCHAR(64) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(1200) NOT NULL,
    "category" VARCHAR(24) NOT NULL,
    "difficulty" VARCHAR(12) NOT NULL,
    "definition" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MissionDefinition_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlayerMission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "missionId" VARCHAR(64) NOT NULL,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "status" "MissionStatus" NOT NULL DEFAULT 'ACTIVE',
    "progress" JSONB NOT NULL,
    "tracked" BOOLEAN NOT NULL DEFAULT false,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlayerMission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MissionReward" (
    "id" TEXT NOT NULL,
    "missionId" VARCHAR(64) NOT NULL,
    "rewardType" "MissionRewardType" NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    CONSTRAINT "MissionReward_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlayerReward" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "missionId" VARCHAR(64) NOT NULL,
    "playerMissionId" TEXT NOT NULL,
    "rewardType" "MissionRewardType" NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlayerReward_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlayerMissionEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "playerMissionId" TEXT NOT NULL,
    "eventId" VARCHAR(64) NOT NULL,
    "objectiveId" VARCHAR(64) NOT NULL,
    "eventType" VARCHAR(32) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlayerMissionEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MissionDefinition_slug_key" ON "MissionDefinition"("slug");
CREATE INDEX "MissionDefinition_isActive_category_idx" ON "MissionDefinition"("isActive", "category");
CREATE UNIQUE INDEX "PlayerMission_userId_missionId_attempt_key" ON "PlayerMission"("userId", "missionId", "attempt");
CREATE INDEX "PlayerMission_userId_status_updatedAt_idx" ON "PlayerMission"("userId", "status", "updatedAt");
CREATE INDEX "PlayerMission_missionId_status_idx" ON "PlayerMission"("missionId", "status");
CREATE INDEX "MissionReward_missionId_rewardType_idx" ON "MissionReward"("missionId", "rewardType");
CREATE UNIQUE INDEX "PlayerReward_userId_playerMissionId_rewardType_key" ON "PlayerReward"("userId", "playerMissionId", "rewardType");
CREATE INDEX "PlayerReward_userId_createdAt_idx" ON "PlayerReward"("userId", "createdAt");
CREATE UNIQUE INDEX "PlayerMissionEvent_playerMissionId_eventId_key" ON "PlayerMissionEvent"("playerMissionId", "eventId");
CREATE INDEX "PlayerMissionEvent_userId_createdAt_idx" ON "PlayerMissionEvent"("userId", "createdAt");

ALTER TABLE "PlayerMission" ADD CONSTRAINT "PlayerMission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerMission" ADD CONSTRAINT "PlayerMission_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "MissionDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MissionReward" ADD CONSTRAINT "MissionReward_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "MissionDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerReward" ADD CONSTRAINT "PlayerReward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerReward" ADD CONSTRAINT "PlayerReward_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "MissionDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerReward" ADD CONSTRAINT "PlayerReward_playerMissionId_fkey" FOREIGN KEY ("playerMissionId") REFERENCES "PlayerMission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerMissionEvent" ADD CONSTRAINT "PlayerMissionEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerMissionEvent" ADD CONSTRAINT "PlayerMissionEvent_playerMissionId_fkey" FOREIGN KEY ("playerMissionId") REFERENCES "PlayerMission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
