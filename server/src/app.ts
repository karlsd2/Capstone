import cors from "cors"
import express from "express"
import helmet from "helmet"
import { createSessionMiddleware } from "./auth/session.js"
import { env } from "./config/env.js"
import { errorHandler } from "./http/errorHandler.js"
import { notFoundHandler } from "./http/notFound.js"
import { getPrismaClient } from "./lib/prisma.js"
import { authRouter } from "./routes/auth.js"
import { coachRouter } from "./routes/coach.js"
import { athleteRouter } from "./routes/athlete.js"
import { registrationRouter } from "./routes/registrations.js"
import { tournamentRouter } from "./routes/tournaments.js"
import { competitionRouter } from "./routes/competition.js"
import { notificationsRouter } from "./routes/notifications.js"
import { createHealthRouter } from "./routes/health.js"

interface AppDependencies {
  clientUrl?: string
  getDatabase?: typeof getPrismaClient
}

export function createApp({ clientUrl = env.clientUrl, getDatabase = getPrismaClient }: AppDependencies = {}) {
  const app = express()

  app.disable("x-powered-by")
  app.use(helmet())
  app.use(cors({ origin: clientUrl, credentials: true }))
  app.use(express.json({ limit: "1mb" }))
  app.use(express.urlencoded({ extended: true }))
  app.use(createSessionMiddleware())

  app.get("/", (_request, response) => {
    response.json({ service: "taekflow-api", status: "running" })
  })
  app.use("/api/health", createHealthRouter({ getDatabase }))
  app.use("/api/auth", authRouter)
  app.use("/api", coachRouter)
  app.use("/api", athleteRouter)
  app.use("/api", registrationRouter)
  app.use("/api", tournamentRouter)
  app.use("/api", competitionRouter)
  app.use("/api", notificationsRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
