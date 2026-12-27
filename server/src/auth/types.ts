import type { RoleCode } from "@prisma/client"

declare module "express-session" {
  interface SessionData {
    accountId?: string
    activeRole?: RoleCode
  }
}

export const roleLabels = {
  ATHLETE: "Athlete",
  HEAD_COACH: "Head Coach",
  ASSISTANT_COACH: "Assistant Coach",
  OFFICIAL: "Tournament Official",
  SYSTEM_ADMIN: "System Administrator",
} as const

export type RoleName = keyof typeof roleLabels
