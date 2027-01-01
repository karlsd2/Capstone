import { Router } from "express"
import { z } from "zod"
import { requireRole } from "../auth/roleAccess.js"
import { getPrismaClient } from "../lib/prisma.js"
import { createTournament, getTournament, listTournaments, updateTournament, type TournamentInput } from "../tournament/tournamentService.js"
import { readPagination } from "../http/pagination.js"

const divisionSchema = z.object({
  id: z.string().trim().min(1).max(120),
  event: z.enum(["Kyorugi", "Poomsae"]),
  age: z.string().trim().min(1).max(80),
  gender: z.string().trim().min(1).max(20),
  belt: z.string().trim().min(1).max(80),
  weight: z.string().trim().max(80),
})
const tournamentSchema = z.object({
  id: z.string().trim().max(120).optional(),
  name: z.string().trim().min(1).max(160),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  venue: z.string().trim().min(1).max(160),
  organizer: z.string().trim().max(100).optional(),
  registrationName: z.string().trim().max(160).optional(),
  registrationOpens: z.string().trim().max(30).optional(),
  registrationDeadline: z.string().trim().max(30).optional(),
  registrationClosedEarly: z.boolean().optional(),
  startsAt: z.string().trim().max(10).optional(),
  endsAt: z.string().trim().max(10).optional(),
  assignedOfficials: z.string().trim().max(2000).optional(),
  assignedResources: z.string().trim().max(2000).optional(),
  status: z.enum(["Upcoming", "Registration Open", "Registration Closed", "Ongoing", "Completed", "Cancelled"]),
  divisions: z.array(divisionSchema).min(1).max(200),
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
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    return response.status(409).json({ error: "A tournament or division with these details already exists" })
  }
  if (error instanceof Error && /(not found|already|exists|required|date|division|registration|official|tournament)/i.test(error.message)) {
    return response.status(error.message.toLowerCase().includes("not found") ? 404 : 409).json({ error: error.message })
  }
  next(error)
}

export const tournamentRouter = Router()

tournamentRouter.get("/tournaments", async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const page = readPagination(request.query as Record<string, unknown>)
    const result = await listTournaments(prisma, {
      ...page,
      status: typeof request.query.status === "string" ? request.query.status : undefined,
      search: typeof request.query.search === "string" ? request.query.search : undefined,
    })
    response.json({ tournaments: result.items, pagination: result.pagination })
  } catch (error) { handleError(error, response, next) }
})

tournamentRouter.get("/tournaments/:id", async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const tournament = await getTournament(prisma, String(request.params.id))
    if (!tournament) return response.status(404).json({ error: "Tournament not found" })
    response.json({ tournament })
  } catch (error) { handleError(error, response, next) }
})

tournamentRouter.post("/tournaments", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const input = tournamentSchema.parse(request.body) as TournamentInput
    response.status(201).json({ tournament: await createTournament(prisma, input, request.session.accountId as string) })
  } catch (error) { handleError(error, response, next) }
})

tournamentRouter.patch("/tournaments/:id", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const input = tournamentSchema.parse({ ...request.body, id: String(request.params.id) }) as TournamentInput
    response.json({ tournament: await updateTournament(prisma, String(request.params.id), input, request.session.accountId as string) })
  } catch (error) { handleError(error, response, next) }
})
