import { Router } from "express"
import type { PrismaClient } from "@prisma/client"
import { env } from "../config/env.js"
import { getPrismaClient } from "../lib/prisma.js"

interface HealthDependencies {
  getDatabase: () => PrismaClient | null
}

export function createHealthRouter({ getDatabase = getPrismaClient }: Partial<HealthDependencies> = {}) {
  const healthRouter = Router()

  healthRouter.get("/", async (_request, response) => {
    const prisma = getDatabase()

    if (!prisma) {
      return response.status(200).json({
        status: "ok",
        service: "taekflow-api",
        database: "not_configured",
        environment: env.nodeEnv,
      })
    }

    try {
      await prisma.$queryRaw`SELECT 1`

      return response.status(200).json({
        status: "ok",
        service: "taekflow-api",
        database: "connected",
        environment: env.nodeEnv,
      })
    } catch {
      return response.status(503).json({
        status: "degraded",
        service: "taekflow-api",
        database: "unavailable",
        environment: env.nodeEnv,
      })
    }
  })

  return healthRouter
}
