import { Router } from "express"
import { z } from "zod"
import { requireRole } from "../auth/roleAccess.js"
import { getPrismaClient } from "../lib/prisma.js"
import { createTournamentRegistration, listAthleteRegistrations, listOfficialRegistrations, listTeamRegistrations, removeTournamentRegistration } from "../registration/registrationService.js"
import { createNotification, recordActivity } from "../notifications/notificationService.js"
import { readPagination } from "../http/pagination.js"

const registrationSchema = z.object({
  tournamentId: z.string().trim().min(1).max(120),
  tournamentName: z.string().trim().min(1).max(160),
  athleteAccountId: z.string().trim().min(1),
  athleteName: z.string().trim().min(1).max(100).optional(),
  athleteId: z.string().trim().max(120).optional(),
  teamId: z.number().int().positive(),
  teamName: z.string().trim().min(1).max(100).optional(),
  coachName: z.string().trim().max(100).optional(),
  division: z.string().trim().min(1).max(180),
  divisionGender: z.string().trim().max(20).optional(),
  divisionAge: z.string().trim().max(80).optional(),
  belt: z.string().trim().min(1).max(60),
  weight: z.string().trim().min(1).max(60),
  age: z.number().int().min(1).max(100),
  competitionDate: z.string().trim().max(20).optional(),
  registrationOpen: z.boolean().optional(),
})
const removalSchema = z.object({ reason: z.string().trim().min(1).max(2000) })

function database(response: Parameters<import("express").RequestHandler>[1]) {
  const prisma = getPrismaClient()
  if (!prisma) {
    response.status(503).json({ error: "Database is not configured" })
    return null
  }
  return prisma
}

function handleError(error: unknown, response: Parameters<import("express").RequestHandler>[1], next: Parameters<import("express").RequestHandler>[2]) {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    return response.status(409).json({ error: "This athlete already has a registration for the selected division" })
  }
  if (error instanceof Error && /(not found|already|assigned|member|team|registration|official|closed|reason|age|gender|active)/i.test(error.message)) {
    return response.status(error.message.toLowerCase().includes("not found") ? 404 : 409).json({ error: error.message })
  }
  next(error)
}

export const registrationRouter = Router()

registrationRouter.post("/tournaments/:id/registrations", requireRole("HEAD_COACH", "ASSISTANT_COACH"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const input = registrationSchema.parse({ ...request.body, tournamentId: String(request.params.id) })
    const registration = await createTournamentRegistration(prisma, request.session.accountId as string, input)
    const actor = await prisma.userAccount.findUnique({ where: { id: request.session.accountId as string }, select: { fullName: true } })
    await recordActivity(prisma, { actorAccountId: request.session.accountId as string, actorName: actor?.fullName ?? "Coach", action: "Registered athlete for tournament", category: "competition", targetType: "tournament_registration", targetId: registration.id, targetLabel: registration.athleteName, details: `${registration.tournamentName} · ${registration.division}` })
    await createNotification(prisma, { accountId: registration.athleteAccountId, title: "Competition registration submitted", message: `${registration.tournamentName} · ${registration.division}`, category: "competition", link: "/registrations" })
    response.status(201).json({ registration })
  } catch (error) { handleError(error, response, next) }
})

registrationRouter.get("/teams/:id/registrations", requireRole("HEAD_COACH", "ASSISTANT_COACH"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const teamId = Number.parseInt(String(request.params.id), 10)
    if (!Number.isInteger(teamId) || teamId < 1) return response.status(400).json({ error: "Invalid team id" })
    const page = readPagination(request.query as Record<string, unknown>)
    const result = await listTeamRegistrations(prisma, request.session.accountId as string, teamId, page)
    response.json({ registrations: result.items, pagination: result.pagination })
  } catch (error) { handleError(error, response, next) }
})

registrationRouter.get("/registrations", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const page = readPagination(request.query as Record<string, unknown>)
    const result = await listOfficialRegistrations(prisma, {
      tournamentId: typeof request.query.tournamentId === "string" ? request.query.tournamentId : undefined,
      status: typeof request.query.status === "string" ? request.query.status : undefined,
      search: typeof request.query.search === "string" ? request.query.search : undefined,
    }, page)
    response.json({ registrations: result.items, pagination: result.pagination })
  } catch (error) { handleError(error, response, next) }
})

registrationRouter.get("/athletes/me/registrations", requireRole("ATHLETE"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const page = readPagination(request.query as Record<string, unknown>)
    const result = await listAthleteRegistrations(prisma, request.session.accountId as string, page)
    response.json({ registrations: result.items, pagination: result.pagination })
  } catch (error) { handleError(error, response, next) }
})

registrationRouter.patch("/registrations/:id/remove", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const input = removalSchema.parse(request.body)
    const registration = await removeTournamentRegistration(prisma, request.session.accountId as string, String(request.params.id), input.reason)
    const actor = await prisma.userAccount.findUnique({ where: { id: request.session.accountId as string }, select: { fullName: true } })
    await recordActivity(prisma, { actorAccountId: request.session.accountId as string, actorName: actor?.fullName ?? "Tournament official", action: "Removed athlete registration", category: "competition", targetType: "tournament_registration", targetId: registration.id, targetLabel: registration.athleteName, details: input.reason })
    await Promise.all([
      createNotification(prisma, { accountId: registration.athleteAccountId, title: "Registration removed by official", message: input.reason, category: "competition", link: "/registrations" }),
      createNotification(prisma, { accountId: registration.coachAccountId, title: "Athlete registration needs correction", message: `${registration.athleteName} · ${input.reason}`, category: "competition", link: "/registrations" }),
    ])
    response.json({ registration })
  } catch (error) { handleError(error, response, next) }
})
