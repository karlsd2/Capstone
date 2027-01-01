import { Router } from "express"
import { z } from "zod"
import { requireAuthentication, requireRole } from "../auth/roleAccess.js"
import { getPrismaClient } from "../lib/prisma.js"
import { listActivityLogs, listNotifications, markAllNotificationsRead, markNotificationRead } from "../notifications/notificationService.js"
import { readPagination } from "../http/pagination.js"

function database(response: Parameters<import("express").RequestHandler>[1]) {
  const prisma = getPrismaClient()
  if (!prisma) {
    response.status(503).json({ error: "Database is not configured" })
    return null
  }
  return prisma
}

export const notificationsRouter = Router()

notificationsRouter.get("/notifications", requireAuthentication, async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const unreadOnly = z.coerce.boolean().default(false).parse(request.query.unreadOnly ?? false)
    const page = readPagination(request.query as Record<string, unknown>)
    const result = await listNotifications(prisma, request.session.accountId as string, unreadOnly, page)
    response.json({ notifications: result.items, pagination: result.pagination })
  } catch (error) { next(error) }
})

notificationsRouter.patch("/notifications/:id/read", requireAuthentication, async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const id = z.string().min(1).parse(String(request.params.id))
    response.json({ updated: await markNotificationRead(prisma, request.session.accountId as string, id) })
  } catch (error) { next(error) }
})

notificationsRouter.post("/notifications/read-all", requireAuthentication, async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    response.json({ updated: await markAllNotificationsRead(prisma, request.session.accountId as string) })
  } catch (error) { next(error) }
})

notificationsRouter.get("/activity-logs", requireRole("SYSTEM_ADMIN", "OFFICIAL"), async (request, response, next) => {
  try {
    const prisma = database(response)
    if (!prisma) return
    const category = typeof request.query.category === "string" ? request.query.category : undefined
    const query = typeof request.query.query === "string" ? request.query.query : undefined
    const limit = z.coerce.number().int().min(1).max(500).default(200).parse(request.query.limit ?? 200)
    const page = readPagination(request.query as Record<string, unknown>)
    const officialCategories = ["competition", "coach_verification", "team_membership"]
    if (request.session.activeRole === "OFFICIAL" && category && !officialCategories.includes(category)) {
      return response.json({ activity: [] })
    }
    const result = await listActivityLogs(prisma, {
      category,
      categories: request.session.activeRole === "OFFICIAL" ? officialCategories : undefined,
      query,
      limit,
      pagination: page,
    })
    response.json({ activity: result.items, pagination: result.pagination })
  } catch (error) { next(error) }
})
