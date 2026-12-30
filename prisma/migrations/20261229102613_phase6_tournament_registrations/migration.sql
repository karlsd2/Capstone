-- CreateEnum
CREATE TYPE "TournamentRegistrationStatus" AS ENUM ('APPROVED', 'REMOVED');

-- CreateTable
CREATE TABLE "tournament_registrations" (
    "id" TEXT NOT NULL,
    "tournamentId" VARCHAR(120) NOT NULL,
    "tournamentName" VARCHAR(160) NOT NULL,
    "athleteAccountId" TEXT NOT NULL,
    "athleteName" VARCHAR(100) NOT NULL,
    "athleteId" VARCHAR(120),
    "teamId" INTEGER NOT NULL,
    "teamName" VARCHAR(100) NOT NULL,
    "coachAccountId" TEXT NOT NULL,
    "coachName" VARCHAR(100) NOT NULL,
    "division" VARCHAR(180) NOT NULL,
    "divisionGender" VARCHAR(20),
    "divisionAge" VARCHAR(80),
    "belt" VARCHAR(60) NOT NULL,
    "weight" VARCHAR(60) NOT NULL,
    "age" INTEGER NOT NULL,
    "status" "TournamentRegistrationStatus" NOT NULL DEFAULT 'APPROVED',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reviewedBy" TEXT,
    "reviewedByName" VARCHAR(100),
    "reviewedAt" TIMESTAMP(3),
    "remarks" TEXT,

    CONSTRAINT "tournament_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registration_removal_history" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "officialAccountId" TEXT NOT NULL,
    "officialName" VARCHAR(100) NOT NULL,
    "reason" VARCHAR(2000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registration_removal_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tournament_registrations_tournamentId_status_idx" ON "tournament_registrations"("tournamentId", "status");

-- CreateIndex
CREATE INDEX "tournament_registrations_teamId_status_idx" ON "tournament_registrations"("teamId", "status");

-- CreateIndex
CREATE INDEX "tournament_registrations_athleteAccountId_status_idx" ON "tournament_registrations"("athleteAccountId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "tournament_registrations_tournamentId_teamId_athleteAccount_key" ON "tournament_registrations"("tournamentId", "teamId", "athleteAccountId", "division", "weight");

-- CreateIndex
CREATE INDEX "registration_removal_history_registrationId_createdAt_idx" ON "registration_removal_history"("registrationId", "createdAt");

-- AddForeignKey
ALTER TABLE "tournament_registrations" ADD CONSTRAINT "tournament_registrations_athleteAccountId_fkey" FOREIGN KEY ("athleteAccountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_registrations" ADD CONSTRAINT "tournament_registrations_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_registrations" ADD CONSTRAINT "tournament_registrations_coachAccountId_fkey" FOREIGN KEY ("coachAccountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_registrations" ADD CONSTRAINT "tournament_registrations_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_removal_history" ADD CONSTRAINT "registration_removal_history_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "tournament_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_removal_history" ADD CONSTRAINT "registration_removal_history_officialAccountId_fkey" FOREIGN KEY ("officialAccountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
