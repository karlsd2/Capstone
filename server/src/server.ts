import { createApp } from "./app.js"
import { env } from "./config/env.js"
import type { Server } from "node:http"

export interface ServerOptions {
  port?: number
  onStarted?: (server: Server) => void
}

export function startServer({ port = env.apiPort, onStarted }: ServerOptions = {}) {
  const app = createApp()
  const server = app.listen(port, () => {
    console.log(`TaekFlow API listening on http://localhost:${port}`)
    onStarted?.(server)
  })

  return server
}
