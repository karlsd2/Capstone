-- CreateEnum
CREATE TYPE "CompetitionArtifactKind" AS ENUM ('DRAW', 'SCHEDULE_DRAFT', 'SCHEDULE_PUBLICATION', 'RESULT_BOOK', 'RESULT_PUBLICATION');

-- CreateTable
CREATE TABLE "competition_artifacts" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "kind" "CompetitionArtifactKind" NOT NULL,
    "payload" JSONB NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "competition_artifacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "competition_artifacts_kind_publishedAt_idx" ON "competition_artifacts"("kind", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "competition_artifacts_tournamentId_kind_key" ON "competition_artifacts"("tournamentId", "kind");

-- AddForeignKey
ALTER TABLE "competition_artifacts" ADD CONSTRAINT "competition_artifacts_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_artifacts" ADD CONSTRAINT "competition_artifacts_updatedBy_fkey" FOREIGN KEY ("updatedBy") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
