import type { NextFunction, Request, Response } from "express"
import type { RoleCode } from "@prisma/client"
import { getPrismaClient } from "../lib/prisma.js"

export async function requireAuthentication(request: Request, response: Response, next: NextFunction) {
  if (!request.session.accountId) {
    return response.status(401).json({ error: "Authentication required" })
  }

  const prisma = getPrismaClient()
  if (!prisma) {
    return response.status(503).json({ error: "Database is not configured" })
  }

  const account = await prisma.userAccount.findUnique({
    where: { id: request.session.accountId },
    select: { status: true },
  })

  if (!account || account.status !== "ACTIVE") {
    request.session.destroy(() => undefined)
    return response.status(403).json({ error: "This account is not active" })
  }

  next()
}

export function requireRole(...roles: RoleCode[]) {
  return async (request: Request, response: Response, next: NextFunction) => {
    if (!request.session.accountId) {
      return response.status(401).json({ error: "Authentication required" })
    }

    if (!request.session.activeRole || !roles.includes(request.session.activeRole)) {
      return response.status(403).json({ error: "This workspace is not authorized for your account" })
    }

    const prisma = getPrismaClient()
    if (!prisma) {
      return response.status(503).json({ error: "Database is not configured" })
    }

    const account = await prisma.userAccount.findUnique({
      where: { id: request.session.accountId },
      select: {
        status: true,
        roles: {
          where: { role: request.session.activeRole },
          select: { id: true },
        },
      },
    })

    if (!account || account.status !== "ACTIVE" || account.roles.length === 0) {
      request.session.destroy(() => undefined)
      return response.status(403).json({ error: "This account is not active" })
    }

    next()
  }
}
