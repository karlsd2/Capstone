import { disconnectPrisma } from "./lib/prisma.js"
import { startServer } from "./server.js"

const server = startServer()
let isShuttingDown = false

async function shutdown(signal: string) {
  if (isShuttingDown) return
  isShuttingDown = true
  console.log(`${signal} received. Shutting down TaekFlow API.`)

  server.close(async () => {
    await disconnectPrisma()
    process.exit(0)
  })
}

process.once("SIGINT", () => void shutdown("SIGINT"))
process.once("SIGTERM", () => void shutdown("SIGTERM"))
