import { PrismaClient } from "@prisma/client"
import { env } from "../config/env.js"

let prismaClient: PrismaClient | null = null

export function getPrismaClient(databaseUrl = env.databaseUrl) {
  if (!databaseUrl) return null

  if (!prismaClient) {
    prismaClient = new PrismaClient({ datasourceUrl: databaseUrl })
  }

  return prismaClient
}

export async function disconnectPrisma() {
  if (prismaClient) {
    await prismaClient.$disconnect()
    prismaClient = null
  }
}
