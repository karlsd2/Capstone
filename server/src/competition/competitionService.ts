import type { CompetitionArtifactKind, Prisma, PrismaClient } from "@prisma/client"

export type CompetitionArtifactInput = {
  tournamentId: string
  kind: CompetitionArtifactKind
  payload: Prisma.InputJsonValue
}

const publicKinds: CompetitionArtifactKind[] = ["SCHEDULE_PUBLICATION", "RESULT_PUBLICATION"]

function serialize(artifact: {
  tournamentId: string
  kind: CompetitionArtifactKind
  payload: Prisma.JsonValue
  publishedAt: Date | null
  updatedAt: Date
}) {
  return {
    tournamentId: artifact.tournamentId,
    kind: artifact.kind,
    payload: artifact.payload,
    publishedAt: artifact.publishedAt?.toISOString() ?? null,
    updatedAt: artifact.updatedAt.toISOString(),
  }
}

export async function listCompetitionArtifacts(prisma: PrismaClient) {
  const artifacts = await prisma.competitionArtifact.findMany({
    orderBy: [{ tournamentId: "asc" }, { kind: "asc" }],
  })
  return artifacts.map(serialize)
}

export async function listPublishedCompetitionArtifacts(prisma: PrismaClient) {
  const artifacts = await prisma.competitionArtifact.findMany({
    where: { kind: { in: publicKinds }, publishedAt: { not: null } },
    orderBy: [{ tournamentId: "asc" }, { kind: "asc" }],
  })
  return artifacts.map(serialize)
}

export async function getCompetitionArtifacts(prisma: PrismaClient, tournamentId: string, publishedOnly = false) {
  const artifacts = await prisma.competitionArtifact.findMany({
    where: {
      tournamentId,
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
  const tournament = await prisma.tournament.findUnique({ where: { id: input.tournamentId }, select: { id: true } })
  if (!tournament) throw new Error("Tournament not found")

  const shouldPublish = input.kind === "SCHEDULE_PUBLICATION" || input.kind === "RESULT_PUBLICATION"
  const artifact = await prisma.competitionArtifact.upsert({
    where: { tournamentId_kind: { tournamentId: input.tournamentId, kind: input.kind } },
    update: {
      payload: input.payload,
      updatedBy,
      ...(shouldPublish ? { publishedAt: new Date() } : {}),
    },
    create: {
      tournamentId: input.tournamentId,
      kind: input.kind,
      payload: input.payload,
      updatedBy,
      publishedAt: shouldPublish ? new Date() : null,
    },
  })
  return serialize(artifact)
}

export async function deleteCompetitionArtifact(prisma: PrismaClient, tournamentId: string, kind: CompetitionArtifactKind) {
  const artifact = await prisma.competitionArtifact.findUnique({ where: { tournamentId_kind: { tournamentId, kind } } })
  if (!artifact) return false
  await prisma.competitionArtifact.delete({ where: { id: artifact.id } })
  return true
}
