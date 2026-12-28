-- CreateEnum
CREATE TYPE "CoachApplicationStatus" AS ENUM ('PENDING_VERIFICATION', 'UNDER_REVIEW', 'REQUIRES_CORRECTION', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CoachDesignation" AS ENUM ('HEAD_COACH', 'ASSISTANT_COACH');

-- CreateEnum
CREATE TYPE "ApplicationTeamType" AS ENUM ('EXISTING', 'NEW');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('ACTIVE', 'REMOVED');

-- CreateTable
CREATE TABLE "teams" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "normalizedName" VARCHAR(100) NOT NULL,
    "location" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "contactEmail" VARCHAR(254),
    "phone" VARCHAR(32),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_memberships" (
    "id" TEXT NOT NULL,
    "teamId" INTEGER NOT NULL,
    "accountId" TEXT NOT NULL,
    "designation" "CoachDesignation" NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coach_applications" (
    "id" TEXT NOT NULL,
    "reference" VARCHAR(32) NOT NULL,
    "status" "CoachApplicationStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "fullName" VARCHAR(100) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "contact" VARCHAR(40) NOT NULL,
    "address" VARCHAR(200) NOT NULL,
    "licenseNumber" VARCHAR(80) NOT NULL,
    "issuingOrganization" VARCHAR(120) NOT NULL,
    "expirationDate" VARCHAR(20),
    "experience" VARCHAR(1000) NOT NULL,
    "certificateName" VARCHAR(255) NOT NULL,
    "certificateSize" INTEGER NOT NULL,
    "certificateType" VARCHAR(120) NOT NULL,
    "designation" "CoachDesignation" NOT NULL,
    "teamType" "ApplicationTeamType" NOT NULL,
    "teamName" VARCHAR(100) NOT NULL,
    "teamLocation" VARCHAR(160) NOT NULL,
    "affiliationDocumentName" VARCHAR(255) NOT NULL,
    "affiliationDocumentSize" INTEGER NOT NULL,
    "affiliationDocumentType" VARCHAR(120) NOT NULL,
    "passwordHash" TEXT,
    "administratorRemarks" TEXT NOT NULL DEFAULT '',
    "notification" TEXT,
    "accountId" TEXT,
    "teamId" INTEGER,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coach_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coach_application_history" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "status" "CoachApplicationStatus" NOT NULL,
    "actor" VARCHAR(100) NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coach_application_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "teams_normalizedName_key" ON "teams"("normalizedName");

-- CreateIndex
CREATE INDEX "teams_name_idx" ON "teams"("name");

-- CreateIndex
CREATE INDEX "team_memberships_accountId_status_idx" ON "team_memberships"("accountId", "status");

-- CreateIndex
CREATE INDEX "team_memberships_teamId_designation_status_idx" ON "team_memberships"("teamId", "designation", "status");

-- CreateIndex
CREATE UNIQUE INDEX "team_memberships_teamId_accountId_key" ON "team_memberships"("teamId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "coach_applications_reference_key" ON "coach_applications"("reference");

-- CreateIndex
CREATE INDEX "coach_applications_status_idx" ON "coach_applications"("status");

-- CreateIndex
CREATE INDEX "coach_applications_email_idx" ON "coach_applications"("email");

-- CreateIndex
CREATE INDEX "coach_applications_teamId_idx" ON "coach_applications"("teamId");

-- CreateIndex
CREATE INDEX "coach_application_history_applicationId_createdAt_idx" ON "coach_application_history"("applicationId", "createdAt");

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_applications" ADD CONSTRAINT "coach_applications_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_applications" ADD CONSTRAINT "coach_applications_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_application_history" ADD CONSTRAINT "coach_application_history_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "coach_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
