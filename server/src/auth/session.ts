import connectPgSimple from "connect-pg-simple"
import session from "express-session"
import pg from "pg"
import { env } from "../config/env.js"

const PgSession = connectPgSimple(session)

export function createSessionMiddleware() {
  if (!env.sessionSecret) {
    throw new Error("SESSION_SECRET is required to start the authenticated API")
  }

  const pool = env.databaseUrl
    ? new pg.Pool({ connectionString: env.databaseUrl })
    : undefined

  if (!pool) {
    throw new Error("DATABASE_URL is required to start the authenticated API")
  }

  return session({
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    proxy: env.nodeEnv === "production",
    cookie: {
      httpOnly: true,
      secure: env.nodeEnv === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 8,
    },
    store: new PgSession({
      pool,
      createTableIfMissing: true,
    }),
  })
}
