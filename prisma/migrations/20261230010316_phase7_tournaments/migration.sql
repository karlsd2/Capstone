-- CreateEnum
CREATE TYPE "TournamentStatus" AS ENUM ('UPCOMING', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED', 'ONGOING', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "tournament_registrations" ADD COLUMN     "tournamentDbId" TEXT;

-- CreateTable
CREATE TABLE "tournaments" (
    "id" VARCHAR(120) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "normalizedName" VARCHAR(160) NOT NULL,
    "date" VARCHAR(20) NOT NULL,
    "endDate" VARCHAR(20) NOT NULL,
    "venue" VARCHAR(160) NOT NULL,
    "organizer" VARCHAR(100) NOT NULL,
    "organizerAccountId" TEXT,
    "registrationName" VARCHAR(160),
    "registrationOpens" VARCHAR(30),
    "registrationDeadline" VARCHAR(30),
    "registrationClosedEarly" BOOLEAN NOT NULL DEFAULT false,
    "startsAt" VARCHAR(10),
    "endsAt" VARCHAR(10),
    "assignedOfficials" TEXT,
    "assignedResources" TEXT,
    "status" "TournamentStatus" NOT NULL DEFAULT 'UPCOMING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tournaments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tournament_divisions" (
    "id" VARCHAR(120) NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "event" VARCHAR(20) NOT NULL,
    "age" VARCHAR(80) NOT NULL,
    "gender" VARCHAR(20) NOT NULL,
    "belt" VARCHAR(80) NOT NULL,
    "weight" VARCHAR(80) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tournament_divisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tournaments_normalizedName_key" ON "tournaments"("normalizedName");

-- CreateIndex
CREATE INDEX "tournaments_status_date_idx" ON "tournaments"("status", "date");

-- CreateIndex
CREATE INDEX "tournament_divisions_tournamentId_idx" ON "tournament_divisions"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "tournament_divisions_tournamentId_event_age_gender_belt_wei_key" ON "tournament_divisions"("tournamentId", "event", "age", "gender", "belt", "weight");

-- AddForeignKey
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_organizerAccountId_fkey" FOREIGN KEY ("organizerAccountId") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_divisions" ADD CONSTRAINT "tournament_divisions_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_registrations" ADD CONSTRAINT "tournament_registrations_tournamentDbId_fkey" FOREIGN KEY ("tournamentDbId") REFERENCES "tournaments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
