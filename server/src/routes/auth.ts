import { Router, type Request } from "express"
import { z } from "zod"
import { authenticateAccount, createAthleteAccount, accountRoles } from "../auth/authService.js"
import { requireAuthentication } from "../auth/roleAccess.js"
import { getPrismaClient } from "../lib/prisma.js"
import { recordActivity } from "../notifications/notificationService.js"

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
})

const athleteRegistrationSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(100),
  password: z.string().min(8).max(128),
})

const workspaceSchema = z.object({
  role: z.enum(["ATHLETE", "HEAD_COACH", "ASSISTANT_COACH", "OFFICIAL", "SYSTEM_ADMIN"]),
})

export const authRouter = Router()

authRouter.post("/register/athlete", async (request, response, next) => {
  try {
    const input = athleteRegistrationSchema.parse(request.body)
    const account = await createAthleteAccount(input)
    request.session.accountId = account.id
    request.session.activeRole = "ATHLETE"

    response.status(201).json({
      account,
      roles: ["ATHLETE"],
      activeRole: "ATHLETE",
    })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return response.status(409).json({ error: "An account with this email already exists" })
    }
    next(error)
  }
})

authRouter.post("/login", async (request, response, next) => {
  try {
    const input = loginSchema.parse(request.body)
    const account = await authenticateAccount(input.email, input.password)

    if (!account) {
      return response.status(401).json({ error: "Invalid email or password" })
    }

    await regenerateSession(request)
    request.session.accountId = account.id
    request.session.activeRole = account.roles.length === 1 ? account.roles[0] : undefined

    const prisma = getPrismaClient()
    if (prisma) {
      await recordActivity(prisma, {
        actorAccountId: account.id,
        actorName: account.fullName,
        action: "Signed in",
        category: "authentication",
        targetType: "account",
        targetId: account.id,
        targetLabel: account.email,
      })
    }

    response.json({
      account: { id: account.id, email: account.email, fullName: account.fullName },
      roles: account.roles,
      activeRole: request.session.activeRole ?? null,
      requiresWorkspaceSelection: account.roles.length > 1,
    })
  } catch (error) {
    next(error)
  }
})

authRouter.get("/session", requireAuthentication, async (request, response, next) => {
  try {
    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })

    const account = await prisma.userAccount.findUnique({
      where: { id: request.session.accountId },
      select: { id: true, email: true, fullName: true, status: true },
    })
    if (!account || account.status !== "ACTIVE") {
      request.session.destroy(() => undefined)
      return response.status(401).json({ error: "Session is no longer active" })
    }

    const roles = await accountRoles(account.id)
    const activeRole = request.session.activeRole && roles.includes(request.session.activeRole)
      ? request.session.activeRole
      : null
    response.json({ account, roles, activeRole })
  } catch (error) {
    next(error)
  }
})

authRouter.post("/workspace", requireAuthentication, async (request, response, next) => {
  try {
    const { role } = workspaceSchema.parse(request.body)
    const accountId = request.session.accountId as string
    const roles = await accountRoles(accountId)
    if (!roles.includes(role)) {
      return response.status(403).json({ error: "This workspace is not assigned to your account" })
    }

    const prisma = getPrismaClient()
    if (!prisma) return response.status(503).json({ error: "Database is not configured" })
    await regenerateSession(request)
    request.session.accountId = accountId
    request.session.activeRole = role
    const account = await prisma.userAccount.findUnique({
      where: { id: accountId },
      select: { id: true, email: true, fullName: true, status: true },
    })
    response.json({ account, roles, activeRole: role })
  } catch (error) {
    next(error)
  }
})

authRouter.post("/logout", (request, response, next) => {
  request.session.destroy(error => {
    if (error) return next(error)
    response.clearCookie("connect.sid")
    response.status(204).send()
  })
})

function regenerateSession(request: Request) {
  return new Promise<void>((resolve, reject) => {
    request.session.regenerate(error => (error ? reject(error) : resolve()))
  })
}

function isUniqueConstraintError(error: unknown): error is { code: string } {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002"
}
