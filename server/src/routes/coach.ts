import { Router } from "express"
import { z } from "zod"
import { requireAuthentication, requireRole } from "../auth/roleAccess.js"
import { getPrismaClient } from "../lib/prisma.js"
import { createApplication, createTeam, decideApplication, getApplicationStatus, getTeam, listApplications, listTeams, resubmitApplication, serializeTeam, updateTeam, type ApiDesignation, type ApiTeamType, type DecisionStatus } from "../coach/coachService.js"
import { createNotification, recordActivity } from "../notifications/notificationService.js"
import { readPagination } from "../http/pagination.js"

const documentSchema = z.object({ name: z.string().trim().min(1).max(255), size: z.number().int().positive().max(5 * 1024 * 1024), type: z.string().trim().min(1).max(120) })
const applicationSchema = z.object({
  fullName: z.string().trim().min(2).max(100), email: z.string().trim().email(), contact: z.string().trim().min(3).max(40),
  address: z.string().trim().min(3).max(200), licenseNumber: z.string().trim().min(1).max(80),
  issuingOrganization: z.string().trim().min(2).max(120), expirationDate: z.string().trim().max(20).optional(),
  experience: z.string().trim().min(5).max(1000), certificate: documentSchema,
  designation: z.enum(["Head Coach", "Assistant Coach"]), teamType: z.enum(["existing", "new"]),
  teamName: z.string().trim().min(2).max(100), teamLocation: z.string().trim().min(2).max(160),
  affiliationDocument: documentSchema, password: z.string().min(8).max(128),
})
const statusSchema = z.object({ reference: z.string().trim().min(3).max(32), email: z.string().trim().email(), password: z.string().min(1).max(128) })
const decisionSchema = z.object({ status: z.enum(["Under Review", "Requires Correction", "Approved", "Rejected"]), remarks: z.string().max(2000).optional() })
const teamSchema = z.object({ name: z.string().trim().min(2).max(100), location: z.string().trim().min(2).max(160), description: z.string().max(1000).optional(), contactEmail: z.string().email().optional().or(z.literal("")), phone: z.string().max(32).optional() })

export const coachRouter = Router()

coachRouter.get("/teams", async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const page = readPagination(request.query as Record<string, unknown>)
    const result = await listTeams(prisma, { ...page, search: typeof request.query.search === "string" ? request.query.search : undefined })
    response.json({ teams: result.items, pagination: result.pagination })
  } catch (error) { next(error) }
})

coachRouter.get("/teams/mine", requireAuthentication, async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const memberships = await prisma.teamMembership.findMany({
      where: { accountId: request.session.accountId, status: "ACTIVE" },
      include: { team: { include: teamIncludeForRoute() } },
    })
    response.json({ teams: memberships.map(item => serializeTeam(item.team)) })
  } catch (error) { next(error) }
})

coachRouter.get("/teams/:id", async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const id = Number.parseInt(request.params.id, 10)
    if (!Number.isInteger(id)) return response.status(400).json({ error: "Invalid team id" })
    const team = await getTeam(prisma, id)
    if (!team) return response.status(404).json({ error: "Team not found" })
    response.json({ team })
  } catch (error) { next(error) }
})

coachRouter.post("/teams", requireRole("HEAD_COACH"), async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const input = teamSchema.parse(request.body)
    response.status(201).json({ team: await createTeam(prisma, input, request.session.accountId as string) })
  } catch (error) {
    if (error instanceof Error && error.message.includes("already exists")) return response.status(409).json({ error: error.message })
    next(error)
  }
})

coachRouter.patch("/teams/:id", requireRole("HEAD_COACH"), async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const id = Number.parseInt(String(request.params.id), 10)
    if (!Number.isInteger(id)) return response.status(400).json({ error: "Invalid team id" })
    const input = teamSchema.parse(request.body)
    response.json({ team: await updateTeam(prisma, id, input, request.session.accountId as string) })
  } catch (error) {
    if (error instanceof Error && /(team|assigned|exists|manage)/i.test(error.message)) return response.status(409).json({ error: error.message })
    next(error)
  }
})

coachRouter.post("/coach-applications", async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const input = applicationSchema.parse(request.body)
    const application = await createApplication(prisma, input as {
      fullName: string; email: string; contact: string; address: string; licenseNumber: string; issuingOrganization: string;
      expirationDate?: string; experience: string; certificate: { name: string; size: number; type: string };
      designation: ApiDesignation; teamType: ApiTeamType; teamName: string; teamLocation: string;
      affiliationDocument: { name: string; size: number; type: string }; password: string;
    })
    response.status(201).json({ application })
  } catch (error) {
    if (error instanceof Error && /(already|select|proposed)/i.test(error.message)) return response.status(409).json({ error: error.message })
    next(error)
  }
})

coachRouter.post("/coach-applications/status", async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    response.json({ application: await getApplicationStatus(prisma, statusSchema.parse(request.body)) })
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Check your")) return response.status(401).json({ error: error.message })
    next(error)
  }
})

coachRouter.patch("/coach-applications/:id/resubmit", async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const input = applicationSchema.parse(request.body)
    const application = await resubmitApplication(prisma, String(request.params.id), input as {
      fullName: string; email: string; contact: string; address: string; licenseNumber: string; issuingOrganization: string;
      expirationDate?: string; experience: string; certificate: { name: string; size: number; type: string };
      designation: ApiDesignation; teamType: ApiTeamType; teamName: string; teamLocation: string;
      affiliationDocument: { name: string; size: number; type: string }; password: string;
    })
    response.json({ application })
  } catch (error) {
    if (error instanceof Error && /(application|password|team|registered|original|correction)/i.test(error.message)) return response.status(409).json({ error: error.message })
    next(error)
  }
})

coachRouter.get("/coach-applications", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const page = readPagination(request.query as Record<string, unknown>)
    const result = await listApplications(prisma, {
      ...page,
      status: typeof request.query.status === "string" ? request.query.status : undefined,
      search: typeof request.query.search === "string" ? request.query.search : undefined,
    })
    response.json({ applications: result.items, pagination: result.pagination })
  } catch (error) { next(error) }
})

coachRouter.patch("/coach-applications/:id/decision", requireRole("OFFICIAL", "SYSTEM_ADMIN"), async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    const actorAccount = await prisma.userAccount.findUnique({ where: { id: request.session.accountId }, select: { fullName: true } })
    if (!actorAccount) return response.status(401).json({ error: "Authenticated account not found" })
    const input = decisionSchema.parse(request.body)
    const result = await decideApplication(prisma, String(request.params.id), input as { status: DecisionStatus; remarks?: string }, actorAccount.fullName)
    await recordActivity(prisma, {
      actorAccountId: request.session.accountId as string,
      actorName: actorAccount.fullName,
      action: `${input.status} coach application`,
      category: "coach_verification",
      targetType: "coach_application",
      targetId: String(request.params.id),
      targetLabel: result.application.fullName,
      details: input.remarks?.trim() || result.teamAction || undefined,
    })
    if (result.application.accountId) {
      await createNotification(prisma, {
        accountId: result.application.accountId,
        title: `Coach application ${input.status.toLowerCase()}`,
        message: result.application.notification || `Your coach application is now ${input.status.toLowerCase()}.`,
        category: "coach_verification",
        link: "/coach-status",
      })
    }
    response.json(result)
  } catch (error) {
    if (error instanceof Error && /(already|exists|selected|suspended|no longer|not found)/i.test(error.message)) return response.status(409).json({ error: error.message })
    next(error)
  }
})

function teamIncludeForRoute() {
  return {
    memberships: { where: { status: "ACTIVE" as const }, include: { account: { select: { fullName: true, email: true } } } },
    athleteMemberships: { where: { status: "ACTIVE" as const }, select: { id: true, status: true } },
  }
}
