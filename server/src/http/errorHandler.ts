import type { ErrorRequestHandler } from "express"
import { ZodError } from "zod"

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    return response.status(400).json({
      error: "Validation failed",
      details: error.flatten().fieldErrors,
    })
  }

  console.error(error)
  response.status(500).json({ error: "Internal server error" })
}
