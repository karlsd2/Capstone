import type { Prisma, PrismaClient } from "@prisma/client"
import { pagination, type Pagination } from "../http/pagination.js"

export type ActivityInput = {
  actorAccountId?: string
  actorName: string
  action: string
  category: string
  targetType?: string
  targetId?: string
  targetLabel?: string
  details?: string
  metadata?: Prisma.InputJsonValue
}

export async function recordActivity(prisma: PrismaClient, input: ActivityInput) {
  return prisma.activityLog.create({ data: input })
}

export async function createNotification(
  prisma: PrismaClient,
  input: { accountId: string; title: string; message: string; category: string; link?: string; metadata?: Prisma.InputJsonValue },
) {
  return prisma.notification.create({ data: input })
}

export async function listNotifications(prisma: PrismaClient, accountId: string, unreadOnly = false, options: Pagination = { page: 1, pageSize: 20, skip: 0 }) {
  const where = { accountId, ...(unreadOnly ? { readAt: null } : {}) }
  const [total, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: options.skip,
      take: options.pageSize,
    }),
  ])
  return { items: rows.map(row => ({
    id: row.id,
    title: row.title,
    message: row.message,
    category: row.category,
    link: row.link,
    metadata: row.metadata,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    read: Boolean(row.readAt),
  })), pagination: pagination(options.page, options.pageSize, total) }
}

export async function markNotificationRead(prisma: PrismaClient, accountId: string, id: string) {
  const result = await prisma.notification.updateMany({
    where: { id, accountId, readAt: null },
    data: { readAt: new Date() },
  })
  return result.count > 0
}

export async function markAllNotificationsRead(prisma: PrismaClient, accountId: string) {
  const result = await prisma.notification.updateMany({ where: { accountId, readAt: null }, data: { readAt: new Date() } })
  return result.count
}

export async function listActivityLogs(prisma: PrismaClient, options: { category?: string; categories?: string[]; query?: string; limit?: number; pagination?: Pagination } = {}) {
  const query = options.query?.trim()
  const where: Prisma.ActivityLogWhereInput = {
    ...(options.category ? { category: options.category } : options.categories?.length ? { category: { in: options.categories } } : {}),
    ...(query ? { OR: [
      { actorName: { contains: query, mode: "insensitive" } },
      { action: { contains: query, mode: "insensitive" } },
      { targetLabel: { contains: query, mode: "insensitive" } },
      { details: { contains: query, mode: "insensitive" } },
    ] } : {}),
  }
  const page = options.pagination
  const take = page?.pageSize ?? Math.min(options.limit ?? 200, 500)
  const [total, rows] = await Promise.all([
    prisma.activityLog.count({ where }),
    prisma.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: page?.skip, take }),
  ])
  return { items: rows.map(row => ({
    id: row.id,
    actorName: row.actorName,
    action: row.action,
    category: row.category,
    targetType: row.targetType,
    targetId: row.targetId,
    targetLabel: row.targetLabel,
    details: row.details,
    createdAt: row.createdAt.toISOString(),
  })), pagination: pagination(page?.page ?? 1, (page?.pageSize ?? take) as 10 | 20 | 50, total) }
}
