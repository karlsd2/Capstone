-- CreateEnum
CREATE TYPE "AthleteTeamRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "athlete_profiles" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "birthdate" VARCHAR(20),
    "gender" VARCHAR(20),
    "phone" VARCHAR(40),
    "address" VARCHAR(200),
    "emergencyContact" VARCHAR(120),
    "weightKg" VARCHAR(20),
    "division" VARCHAR(120),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "athlete_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "athlete_team_requests" (
    "id" TEXT NOT NULL,
    "athleteAccountId" TEXT NOT NULL,
    "teamId" INTEGER NOT NULL,
    "status" "AthleteTeamRequestStatus" NOT NULL DEFAULT 'PENDING',
    "message" TEXT,
    "reviewerRemarks" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "athlete_team_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "athlete_team_memberships" (
    "id" TEXT NOT NULL,
    "athleteAccountId" TEXT NOT NULL,
    "teamId" INTEGER NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "athlete_team_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "athlete_profiles_accountId_key" ON "athlete_profiles"("accountId");

-- CreateIndex
CREATE INDEX "athlete_team_requests_teamId_status_idx" ON "athlete_team_requests"("teamId", "status");

-- CreateIndex
CREATE INDEX "athlete_team_requests_athleteAccountId_status_idx" ON "athlete_team_requests"("athleteAccountId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "athlete_team_requests_athleteAccountId_teamId_key" ON "athlete_team_requests"("athleteAccountId", "teamId");

-- CreateIndex
CREATE INDEX "athlete_team_memberships_teamId_status_idx" ON "athlete_team_memberships"("teamId", "status");

-- CreateIndex
CREATE INDEX "athlete_team_memberships_athleteAccountId_status_idx" ON "athlete_team_memberships"("athleteAccountId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "athlete_team_memberships_athleteAccountId_teamId_key" ON "athlete_team_memberships"("athleteAccountId", "teamId");

-- AddForeignKey
ALTER TABLE "athlete_profiles" ADD CONSTRAINT "athlete_profiles_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "athlete_team_requests" ADD CONSTRAINT "athlete_team_requests_athleteAccountId_fkey" FOREIGN KEY ("athleteAccountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "athlete_team_requests" ADD CONSTRAINT "athlete_team_requests_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "athlete_team_requests" ADD CONSTRAINT "athlete_team_requests_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "athlete_team_memberships" ADD CONSTRAINT "athlete_team_memberships_athleteAccountId_fkey" FOREIGN KEY ("athleteAccountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "athlete_team_memberships" ADD CONSTRAINT "athlete_team_memberships_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
