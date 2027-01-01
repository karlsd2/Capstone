import { Router } from "express"
import { z } from "zod"
import { requireRole } from "../auth/roleAccess.js"
import { getPrismaClient } from "../lib/prisma.js"
import {
  createJoinRequest,
  decideJoinRequest,
  getAthleteWorkspace,
  listAthleteRequests,
  listTeamJoinRequests,
  listTeamRoster,
  updateAthleteProfile,
  withdrawJoinRequest,
  type AthleteRequestDecision,
} from "../athlete/athleteService.js"
import { createNotification, recordActivity } from "../notifications/notificationService.js"

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  birthdate: z.string().trim().max(20).optional(),
  gender: z.string().trim().max(20).optional(),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(200).optional(),
  emergencyContact: z.string().trim().max(120).optional(),
  weightKg: z.string().trim().max(20).optional(),
  division: z.string().trim().max(120).optional(),
})
const joinRequestSchema = z.object({ message: z.string().trim().max(500).optional() })
const decisionSchema = z.object({ decision: z.enum(["APPROVED", "REJECTED"]), remarks: z.string().trim().max(2000).optional() })

const teamIdFrom = (value: string) => {
  const id = Number.parseInt(value, 10)
  if (!Number.isInteger(id) || id < 1) throw new Error("Invalid team id")
  return id
}

function prismaOr503(response: Parameters<import("express").RequestHandler>[1]) {
  const prisma = getPrismaClient()
  if (!prisma) {
    response.status(503).json({ error: "Database is not configured" })
    return null
  }
  return prisma
}

function handleError(error: unknown, response: Parameters<import("express").RequestHandler>[1], next: Parameters<import("express").RequestHandler>[2]) {
  if (error instanceof Error && /(not found|already|pending|assigned|member|team|review|withdraw|pending)/i.test(error.message)) {
    return response.status(error.message.includes("not found") ? 404 : 409).json({ error: error.message })
  }
  next(error)
}

export const athleteRouter = Router()

athleteRouter.get("/athletes/me", requireRole("ATHLETE"), async (request, response, next) => {
  try {
    const prisma = prismaOr503(response)
    if (!prisma) return
    response.json(await getAthleteWorkspace(prisma, request.session.accountId as string))
  } catch (error) { handleError(error, response, next) }
})

athleteRouter.patch("/athletes/me", requireRole("ATHLETE"), async (request, response, next) => {
  try {
    const prisma = prismaOr503(response)
    if (!prisma) return
    const profile = await updateAthleteProfile(prisma, request.session.accountId as string, profileSchema.parse(request.body))
    response.json({ profile })
  } catch (error) { handleError(error, response, next) }
})

athleteRouter.get("/athletes/me/team-requests", requireRole("ATHLETE"), async (request, response, next) => {
  try {
    const prisma = prismaOr503(response)
    if (!prisma) return
    response.json({ requests: await listAthleteRequests(prisma, request.session.accountId as string) })
  } catch (error) { handleError(error, response, next) }
})

athleteRouter.post("/teams/:id/join-requests", requireRole("ATHLETE"), async (request, response, next) => {
  try {
    const prisma = prismaOr503(response)
    if (!prisma) return
    const teamId = teamIdFrom(String(request.params.id))
    const input = joinRequestSchema.parse(request.body ?? {})
    const joinRequest = await createJoinRequest(prisma, request.session.accountId as string, teamId, input.message)
    const actor = await prisma.userAccount.findUnique({ where: { id: request.session.accountId as string }, select: { fullName: true } })
    await recordActivity(prisma, { actorAccountId: request.session.accountId as string, actorName: actor?.fullName ?? "Athlete", action: "Submitted team join request", category: "team_membership", targetType: "team_join_request", targetId: joinRequest.id, targetLabel: joinRequest.team.name })
    const coaches = await prisma.teamMembership.findMany({ where: { teamId, status: "ACTIVE", designation: "HEAD_COACH" }, select: { accountId: true } })
    await Promise.all(coaches.map(coach => createNotification(prisma, { accountId: coach.accountId, title: "New athlete join request", message: `${joinRequest.athlete.fullName} requested to join ${joinRequest.team.name}.`, category: "team_membership", link: "/join-requests" })))
    response.status(201).json({ request: joinRequest })
  } catch (error) { handleError(error, response, next) }
})

athleteRouter.patch("/athlete-team-requests/:id/withdraw", requireRole("ATHLETE"), async (request, response, next) => {
  try {
    const prisma = prismaOr503(response)
    if (!prisma) return
    const joinRequest = await withdrawJoinRequest(prisma, request.session.accountId as string, String(request.params.id))
    response.json({ request: joinRequest })
  } catch (error) { handleError(error, response, next) }
})

athleteRouter.get("/teams/:id/join-requests", requireRole("HEAD_COACH"), async (request, response, next) => {
  try {
    const prisma = prismaOr503(response)
    if (!prisma) return
    const requests = await listTeamJoinRequests(prisma, request.session.accountId as string, teamIdFrom(String(request.params.id)))
    response.json({ requests })
  } catch (error) { handleError(error, response, next) }
})

athleteRouter.patch("/athlete-team-requests/:id/decision", requireRole("HEAD_COACH"), async (request, response, next) => {
  try {
    const prisma = prismaOr503(response)
    if (!prisma) return
    const input = decisionSchema.parse(request.body)
    const joinRequest = await decideJoinRequest(prisma, request.session.accountId as string, String(request.params.id), input.decision as AthleteRequestDecision, input.remarks)
    const actor = await prisma.userAccount.findUnique({ where: { id: request.session.accountId as string }, select: { fullName: true } })
    await recordActivity(prisma, { actorAccountId: request.session.accountId as string, actorName: actor?.fullName ?? "Head Coach", action: `${input.decision === "APPROVED" ? "Approved" : "Rejected"} athlete join request`, category: "team_membership", targetType: "team_join_request", targetId: joinRequest.id, targetLabel: joinRequest.athlete.fullName, details: input.remarks })
    await createNotification(prisma, { accountId: joinRequest.athlete.id, title: `Team join request ${input.decision === "APPROVED" ? "approved" : "rejected"}`, message: input.remarks || `${joinRequest.team.name} reviewed your team request.`, category: "team_membership", link: "/my-team" })
    response.json({ request: joinRequest })
  } catch (error) { handleError(error, response, next) }
})

athleteRouter.get("/teams/:id/roster", requireRole("HEAD_COACH", "ASSISTANT_COACH", "ATHLETE"), async (request, response, next) => {
  try {
    const prisma = prismaOr503(response)
    if (!prisma) return
    const roster = await listTeamRoster(prisma, request.session.accountId as string, teamIdFrom(String(request.params.id)))
    response.json({ roster })
  } catch (error) { handleError(error, response, next) }
})
