import { Router } from "express"
import { z } from "zod"
import type { Prisma } from "@prisma/client"
import { requireRole } from "../auth/roleAccess.js"
import { getPrismaClient } from "../lib/prisma.js"
import {
  deleteCompetitionArtifact,
  getCompetitionArtifacts,
  listCompetitionArtifacts,
  listPublishedCompetitionArtifacts,
  saveCompetitionArtifact,
} from "../competition/competitionService.js"

const kinds = [
  "DRAW", "SCHEDULE_DRAFT", "SCHEDULE_PUBLICATION", "RESULT_BOOK", "RESULT_PUBLICATION",
  "RANKING_PUBLICATION", "MEDAL_PUBLICATION", "REPORT_PUBLICATION",
] as const
const artifactSchema = z.object({
  scopeKey: z.string().trim().min(1).max(180),
  tournamentId: z.string().trim().min(1).max(120).optional(),
  kind: z.enum(kinds),
  payload: z.record(z.string(), z.unknown()),
})

function database(response: Parameters<import("express").RequestHandler>[1]) {
  const prisma = getPrismaClient()
  if (!prisma) {
    response.status(503).json({ error: "Database is not configured" })
    return null
  }
  return prisma
}

function handleError(error: unknown, response: Parameters<import("express").RequestHandler>[1], next: Parameters<import("express").RequestHandler>[2]) {
  if (error instanceof z.ZodError) {
    return response.status(400).json({ error: error.issues[0]?.message || "Invalid competition artifact" })
  }
  if (error instanceof Error && /not found|required|artifact|tournament/i.test(error.message)) {
    return response.status(error.message.toLowerCase().includes("not found") ? 404 : 400).json({ error: error.message })
  }
  next(error)
}

export const competitionRouter = Router()

// Public pages only receive explicitly published competition artifacts. Drafts,
// draw settings, and unpublished result books stay inside the official workspace.
competitionRouter.get("/public/competition-artifacts", async (_request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    response.json({ artifacts: await listPublishedCompetitionArtifacts(prisma) })
  } catch (error) { handleError(error, response, next) }
})

competitionRouter.get("/competition-artifacts", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (_request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    response.json({ artifacts: await listCompetitionArtifacts(prisma) })
  } catch (error) { handleError(error, response, next) }
})

competitionRouter.get("/competition-artifacts/:tournamentId", async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const artifacts = await getCompetitionArtifacts(prisma, String(request.params.tournamentId), true)
    response.json({ artifacts })
  } catch (error) { handleError(error, response, next) }
})

competitionRouter.put("/competition-artifacts/:tournamentId/:kind", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const input = artifactSchema.parse({
      tournamentId: String(request.params.tournamentId),
      scopeKey: String(request.params.tournamentId),
      kind: String(request.params.kind),
      payload: request.body?.payload,
    })
    response.json({ artifact: await saveCompetitionArtifact(prisma, {
      ...input,
      payload: input.payload as Prisma.InputJsonValue,
    }, request.session.accountId as string) })
  } catch (error) { handleError(error, response, next) }
})

competitionRouter.put("/competition-artifacts/scope/:scopeKey/:kind", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const input = artifactSchema.parse({
      scopeKey: String(request.params.scopeKey),
      kind: String(request.params.kind),
      payload: request.body?.payload,
    })
    response.json({ artifact: await saveCompetitionArtifact(prisma, {
      ...input,
      payload: input.payload as Prisma.InputJsonValue,
    }, request.session.accountId as string) })
  } catch (error) { handleError(error, response, next) }
})

competitionRouter.delete("/competition-artifacts/:tournamentId/:kind", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const kind = z.enum(kinds).parse(String(request.params.kind))
    const deleted = await deleteCompetitionArtifact(prisma, String(request.params.tournamentId), kind)
    response.json({ deleted })
  } catch (error) { handleError(error, response, next) }
})
