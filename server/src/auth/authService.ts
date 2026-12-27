import argon2 from "argon2"
import type { RoleCode } from "@prisma/client"
import { getPrismaClient } from "../lib/prisma.js"

export async function authenticateAccount(email: string, password: string) {
  const prisma = getPrismaClient()
  if (!prisma) throw new Error("Database is not configured")

  const account = await prisma.userAccount.findUnique({
    where: { email: email.trim().toLowerCase() },
    include: { roles: { select: { role: true } } },
  })

  if (!account || account.status !== "ACTIVE") return null

  const validPassword = await argon2.verify(account.passwordHash, password)
  if (!validPassword) return null

  return {
    id: account.id,
    email: account.email,
    fullName: account.fullName,
    roles: account.roles.map(({ role }) => role),
  }
}

export async function createAthleteAccount(input: { email: string; fullName: string; password: string }) {
  const prisma = getPrismaClient()
  if (!prisma) throw new Error("Database is not configured")

  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id })

  return prisma.userAccount.create({
    data: {
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName.trim(),
      passwordHash,
      roles: { create: { role: "ATHLETE" } },
    },
    select: { id: true, email: true, fullName: true },
  })
}

export async function accountRoles(accountId: string): Promise<RoleCode[]> {
  const prisma = getPrismaClient()
  if (!prisma) throw new Error("Database is not configured")

  const assignments = await prisma.roleAssignment.findMany({
    where: { accountId },
    select: { role: true },
    orderBy: { createdAt: "asc" },
  })

  return assignments.map(({ role }) => role)
}
