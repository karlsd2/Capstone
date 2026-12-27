import "dotenv/config"

export type NodeEnvironment = "development" | "test" | "production"

export interface AppEnvironment {
  apiPort: number
  clientUrl: string
  databaseUrl?: string
  sessionSecret?: string
  nodeEnv: NodeEnvironment
}

function parsePort(value: string | undefined) {
  const port = Number.parseInt(value ?? "4000", 10)
  return Number.isInteger(port) && port > 0 && port <= 65_535 ? port : 4000
}

function parseNodeEnvironment(value: string | undefined): NodeEnvironment {
  return value === "test" || value === "production" ? value : "development"
}

export function loadEnvironment(source: NodeJS.ProcessEnv = process.env): AppEnvironment {
  return {
    apiPort: parsePort(source.API_PORT),
    clientUrl: source.CLIENT_URL ?? "http://localhost:8443",
    databaseUrl: source.DATABASE_URL,
    sessionSecret: source.SESSION_SECRET,
    nodeEnv: parseNodeEnvironment(source.NODE_ENV),
  }
}

export const env = loadEnvironment()
