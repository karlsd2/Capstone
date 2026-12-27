import argon2 from "argon2"
import { PrismaClient, type RoleCode } from "@prisma/client"

const prisma = new PrismaClient()
const demoPassword = "RegionV2026!"

const demoAccounts: Array<{ email: string; fullName: string; roles: RoleCode[] }> = [
  { email: "admin@tkdregionv.ph", fullName: "System Administrator", roles: ["SYSTEM_ADMIN"] },
  { email: "elena.navarro@tkdv.ph", fullName: "Elena Navarro", roles: ["OFFICIAL"] },
  { email: "r.delacruz@tkdv.ph", fullName: "Ricardo Dela Cruz", roles: ["OFFICIAL", "HEAD_COACH"] },
  { email: "m.gonzales@tkdv.ph", fullName: "Marites Gonzales", roles: ["HEAD_COACH"] },
  { email: "i.lopez@tkdv.ph", fullName: "Irene Lopez", roles: ["ASSISTANT_COACH"] },
  { email: "p.santos@tkdv.ph", fullName: "Pedro Santos", roles: ["ATHLETE"] },
]

const passwordHash = await argon2.hash(demoPassword, { type: argon2.argon2id })

for (const account of demoAccounts) {
  await prisma.userAccount.upsert({
    where: { email: account.email },
    update: { fullName: account.fullName, passwordHash, status: "ACTIVE" },
    create: {
      email: account.email,
      fullName: account.fullName,
      passwordHash,
      roles: { create: account.roles.map(role => ({ role })) },
    },
  })

  const saved = await prisma.userAccount.findUniqueOrThrow({ where: { email: account.email } })
  for (const role of account.roles) {
    await prisma.roleAssignment.upsert({
      where: { accountId_role: { accountId: saved.id, role } },
      update: {},
      create: { accountId: saved.id, role },
    })
  }
}

await prisma.$disconnect()
console.log(`Seeded ${demoAccounts.length} TaekFlow demo accounts.`)
