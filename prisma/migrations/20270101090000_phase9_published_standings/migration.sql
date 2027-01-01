-- Extend competition artifacts to support season-wide published standings and reports.
ALTER TYPE "CompetitionArtifactKind" ADD VALUE 'RANKING_PUBLICATION';
ALTER TYPE "CompetitionArtifactKind" ADD VALUE 'MEDAL_PUBLICATION';
ALTER TYPE "CompetitionArtifactKind" ADD VALUE 'REPORT_PUBLICATION';

DROP INDEX "competition_artifacts_tournamentId_kind_key";

ALTER TABLE "competition_artifacts" ADD COLUMN "scopeKey" VARCHAR(180);
UPDATE "competition_artifacts" SET "scopeKey" = "tournamentId" WHERE "scopeKey" IS NULL;
ALTER TABLE "competition_artifacts" ALTER COLUMN "scopeKey" SET NOT NULL;
ALTER TABLE "competition_artifacts" ALTER COLUMN "tournamentId" DROP NOT NULL;

CREATE INDEX "competition_artifacts_tournamentId_idx" ON "competition_artifacts"("tournamentId");
CREATE UNIQUE INDEX "competition_artifacts_scopeKey_kind_key" ON "competition_artifacts"("scopeKey", "kind");
