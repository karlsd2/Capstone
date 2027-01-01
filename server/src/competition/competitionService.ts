import type { CompetitionArtifactKind, Prisma, PrismaClient } from "@prisma/client"
import { recordActivity } from "../notifications/notificationService.js"

export type CompetitionArtifactInput = {
  scopeKey: string
  tournamentId?: string
  kind: CompetitionArtifactKind
  payload: Prisma.InputJsonValue
}

export const publicKinds: CompetitionArtifactKind[] = [
  "SCHEDULE_PUBLICATION", "RESULT_PUBLICATION", "RANKING_PUBLICATION", "MEDAL_PUBLICATION",
]

function serialize(artifact: {
  tournamentId: string | null
  scopeKey: string
  kind: CompetitionArtifactKind
  payload: Prisma.JsonValue
  publishedAt: Date | null
  updatedAt: Date
}) {
  return {
    tournamentId: artifact.tournamentId,
    scopeKey: artifact.scopeKey,
    kind: artifact.kind,
    payload: artifact.payload,
    publishedAt: artifact.publishedAt?.toISOString() ?? null,
    updatedAt: artifact.updatedAt.toISOString(),
  }
}

export async function listCompetitionArtifacts(prisma: PrismaClient) {
  const artifacts = await prisma.competitionArtifact.findMany({
    orderBy: [{ scopeKey: "asc" }, { kind: "asc" }],
  })
  return artifacts.map(serialize)
}

export async function listPublishedCompetitionArtifacts(prisma: PrismaClient) {
  const artifacts = await prisma.competitionArtifact.findMany({
    where: { kind: { in: publicKinds }, publishedAt: { not: null } },
    orderBy: [{ scopeKey: "asc" }, { kind: "asc" }],
  })
  return artifacts.map(serialize)
}

export async function getCompetitionArtifacts(prisma: PrismaClient, scopeKey: string, publishedOnly = false) {
  const artifacts = await prisma.competitionArtifact.findMany({
    where: {
      scopeKey,
      ...(publishedOnly ? { kind: { in: publicKinds }, publishedAt: { not: null } } : {}),
    },
    orderBy: { kind: "asc" },
  })
  return artifacts.map(serialize)
}

export async function saveCompetitionArtifact(
  prisma: PrismaClient,
  input: CompetitionArtifactInput,
  updatedBy: string,
) {
  if (input.tournamentId) {
    const tournament = await prisma.tournament.findUnique({ where: { id: input.tournamentId }, select: { id: true } })
    if (!tournament) throw new Error("Tournament not found")
  }

  const shouldPublish = publicKinds.includes(input.kind)
  const artifact = await prisma.competitionArtifact.upsert({
    where: { scopeKey_kind: { scopeKey: input.scopeKey, kind: input.kind } },
    update: {
      payload: input.payload,
      updatedBy,
      ...(shouldPublish ? { publishedAt: new Date() } : {}),
    },
    create: {
      scopeKey: input.scopeKey,
      tournamentId: input.tournamentId,
      kind: input.kind,
      payload: input.payload,
      updatedBy,
      publishedAt: shouldPublish ? new Date() : null,
    },
  })
  const actor = await prisma.userAccount.findUnique({ where: { id: updatedBy }, select: { fullName: true } })
  await recordActivity(prisma, {
    actorAccountId: updatedBy,
    actorName: actor?.fullName ?? "Tournament staff",
    action: shouldPublish ? `Published ${input.kind.toLowerCase().replaceAll("_", " ")}` : `Saved ${input.kind.toLowerCase().replaceAll("_", " ")}`,
    category: "competition",
    targetType: "competition_artifact",
    targetId: artifact.id,
    targetLabel: input.scopeKey,
    details: shouldPublish ? "Published competition data is available to the guest view." : "Competition work remains in the official workspace.",
  })
  return serialize(artifact)
}

export async function deleteCompetitionArtifact(prisma: PrismaClient, scopeKey: string, kind: CompetitionArtifactKind) {
  const artifact = await prisma.competitionArtifact.findUnique({ where: { scopeKey_kind: { scopeKey, kind } } })
  if (!artifact) return false
  await prisma.competitionArtifact.delete({ where: { id: artifact.id } })
  await recordActivity(prisma, {
    actorName: "Tournament staff",
    action: `Deleted ${kind.toLowerCase().replaceAll("_", " ")}`,
    category: "competition",
    targetType: "competition_artifact",
    targetLabel: scopeKey,
  })
  return true
}
