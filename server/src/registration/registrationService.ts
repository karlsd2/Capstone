import type { Prisma, PrismaClient, TournamentRegistrationStatus } from "@prisma/client"
import { assertTournamentRegistrationOpen } from "../tournament/tournamentService.js"
import { pagination, type Pagination } from "../http/pagination.js"

type Database = PrismaClient | Prisma.TransactionClient

export type RegistrationInput = {
  tournamentId: string
  tournamentName: string
  athleteAccountId: string
  athleteName?: string
  athleteId?: string
  teamId: number
  teamName?: string
  coachName?: string
  division: string
  divisionGender?: string
  divisionAge?: string
  belt: string
  weight: string
  age: number
  competitionDate?: string
  registrationOpen?: boolean
}

const registrationInclude = {
  athlete: { select: { id: true, fullName: true, email: true } },
  team: { select: { id: true, name: true } },
  coach: { select: { id: true, fullName: true, email: true } },
  reviewer: { select: { id: true, fullName: true, email: true } },
  removalHistory: { orderBy: { createdAt: "desc" as const }, take: 1 },
} satisfies Prisma.TournamentRegistrationInclude

type RegistrationWithRelations = Prisma.TournamentRegistrationGetPayload<{ include: typeof registrationInclude }>

function serializeRegistration(registration: RegistrationWithRelations) {
  return {
    id: registration.id,
    tournamentId: registration.tournamentId,
    tournamentName: registration.tournamentName,
    athleteAccountId: registration.athleteAccountId,
    athleteName: registration.athleteName,
    athleteId: registration.athleteId ?? undefined,
    coach: registration.coachName,
    coachAccountId: registration.coachAccountId,
    teamId: registration.teamId,
    team: registration.teamName,
    division: registration.division,
    divisionGender: registration.divisionGender ?? undefined,
    divisionAge: registration.divisionAge ?? undefined,
    belt: registration.belt,
    weight: registration.weight,
    age: registration.age,
    status: registration.status.toLowerCase(),
    submittedAt: registration.submittedAt.toISOString(),
    reviewedBy: registration.reviewedByName ?? undefined,
    reviewedAt: registration.reviewedAt?.toISOString(),
    remarks: registration.remarks ?? undefined,
    removalHistory: registration.removalHistory.map(item => ({
      official: item.officialName,
      reason: item.reason,
      createdAt: item.createdAt.toISOString(),
    })),
  }
}

function ageFromBirthdate(birthdate: string | null, competitionDate?: string) {
  if (!birthdate || !competitionDate) return undefined
  const birth = new Date(`${birthdate}T00:00:00`)
  const date = new Date(`${competitionDate}T00:00:00`)
  if (Number.isNaN(birth.valueOf()) || Number.isNaN(date.valueOf())) return undefined
  let age = date.getFullYear() - birth.getFullYear()
  const beforeBirthday = date.getMonth() < birth.getMonth() || (date.getMonth() === birth.getMonth() && date.getDate() < birth.getDate())
  if (beforeBirthday) age -= 1
  return age
}

function ageRange(value?: string) {
  if (!value) return undefined
  const normalized = value.replace(/â€“|â€”/g, "-")
  const match = normalized.match(/\b(\d+)\s*[–—-]\s*(\d+)\b/)
  return match ? { min: Number(match[1]), max: Number(match[2]) } : undefined
}

function assertRegistrationDetails(input: RegistrationInput, athleteProfile: { birthdate: string | null; gender: string | null } | null) {
  if (!input.tournamentId.trim() || !input.tournamentName.trim()) throw new Error("Tournament information is required")
  if (!input.division.trim() || !input.belt.trim() || !input.weight.trim()) throw new Error("Division, belt, and weight are required")
  if (!Number.isInteger(input.age) || input.age < 1 || input.age > 100) throw new Error("Enter a valid competition age")
  const range = ageRange(input.divisionAge)
  if (range && (input.age < range.min || input.age > range.max)) throw new Error(`The athlete's age must be ${range.min}-${range.max} for this division`)
  if (input.divisionGender && athleteProfile?.gender && ["Male", "Female"].includes(input.divisionGender) && ["Male", "Female"].includes(athleteProfile.gender) && input.divisionGender !== athleteProfile.gender) {
    throw new Error("The athlete's roster gender does not match this division")
  }
  const calculatedAge = ageFromBirthdate(athleteProfile?.birthdate ?? null, input.competitionDate)
  if (calculatedAge !== undefined && calculatedAge !== input.age) throw new Error("The competition age does not match the athlete's birthdate")
}

export async function createTournamentRegistration(prisma: PrismaClient, coachAccountId: string, input: RegistrationInput) {
  return prisma.$transaction(async tx => {
    const tournament = await assertTournamentRegistrationOpen(tx, input.tournamentId)
    const team = await tx.team.findUnique({ where: { id: input.teamId } })
    if (!team) throw new Error("Team not found")
    const coachMembership = await tx.teamMembership.findFirst({
      where: { teamId: input.teamId, accountId: coachAccountId, status: "ACTIVE", designation: { in: ["HEAD_COACH", "ASSISTANT_COACH"] } },
    })
    if (!coachMembership) throw new Error("You are not assigned to this team")
    const athleteMembership = await tx.athleteTeamMembership.findFirst({
      where: { teamId: input.teamId, athleteAccountId: input.athleteAccountId, status: "ACTIVE" },
      include: { athlete: { select: { id: true, fullName: true, athleteProfile: true } } },
    })
    if (!athleteMembership) throw new Error("The athlete must be an active member of this team")
    assertRegistrationDetails(input, athleteMembership.athlete.athleteProfile)

    const existing = await tx.tournamentRegistration.findUnique({
      where: {
        tournamentId_teamId_athleteAccountId_division_weight: {
          tournamentId: input.tournamentId,
          teamId: input.teamId,
          athleteAccountId: input.athleteAccountId,
          division: input.division,
          weight: input.weight,
        },
      },
    })
    if (existing?.status === "APPROVED") throw new Error("This athlete already has a registration for the selected division")

    const data = {
      tournamentId: input.tournamentId.trim(),
      tournamentDbId: tournament.id,
      tournamentName: tournament.name,
      athleteAccountId: input.athleteAccountId,
      athleteName: athleteMembership.athlete.fullName,
      athleteId: input.athleteId?.trim() || null,
      teamId: team.id,
      teamName: team.name,
      coachAccountId,
      coachName: input.coachName?.trim() || "Coach",
      division: input.division.trim(),
      divisionGender: input.divisionGender?.trim() || null,
      divisionAge: input.divisionAge?.trim() || null,
      belt: input.belt.trim(),
      weight: input.weight.trim(),
      age: input.age,
      status: "APPROVED" as const,
      reviewedBy: null,
      reviewedByName: null,
      reviewedAt: null,
      remarks: null,
    }
    const registration = existing
      ? await tx.tournamentRegistration.update({ where: { id: existing.id }, data, include: registrationInclude })
      : await tx.tournamentRegistration.create({ data, include: registrationInclude })
    return serializeRegistration(registration)
  })
}

export async function listTeamRegistrations(prisma: Database, coachAccountId: string, teamId: number, options: Pagination) {
  const membership = await prisma.teamMembership.findFirst({
    where: { teamId, accountId: coachAccountId, status: "ACTIVE", designation: { in: ["HEAD_COACH", "ASSISTANT_COACH"] } },
  })
  if (!membership) throw new Error("You are not assigned to this team")
  const where = { teamId }
  const [total, registrations] = await Promise.all([
    prisma.tournamentRegistration.count({ where }),
    prisma.tournamentRegistration.findMany({ where, include: registrationInclude, orderBy: { submittedAt: "desc" }, skip: options.skip, take: options.pageSize }),
  ])
  return { items: registrations.map(serializeRegistration), pagination: pagination(options.page, options.pageSize, total) }
}

export async function listOfficialRegistrations(prisma: Database, filters: { tournamentId?: string; status?: string; search?: string }, options: Pagination) {
  const status = filters.status && ["APPROVED", "REMOVED"].includes(filters.status.toUpperCase())
    ? filters.status.toUpperCase() as TournamentRegistrationStatus : undefined
  const search = filters.search?.trim()
  const where: Prisma.TournamentRegistrationWhereInput = {
    tournamentId: filters.tournamentId || undefined,
    status,
    OR: search ? [
      { athleteName: { contains: search, mode: "insensitive" } },
      { teamName: { contains: search, mode: "insensitive" } },
      { tournamentName: { contains: search, mode: "insensitive" } },
      { division: { contains: search, mode: "insensitive" } },
    ] : undefined,
  }
  const [total, registrations] = await Promise.all([
    prisma.tournamentRegistration.count({ where }),
    prisma.tournamentRegistration.findMany({
      where, include: registrationInclude, orderBy: { submittedAt: "desc" }, skip: options.skip, take: options.pageSize,
    }),
  ])
  return { items: registrations.map(serializeRegistration), pagination: pagination(options.page, options.pageSize, total) }
}

export async function listAthleteRegistrations(prisma: Database, athleteAccountId: string, options: Pagination) {
  const where = { athleteAccountId }
  const [total, registrations] = await Promise.all([
    prisma.tournamentRegistration.count({ where }),
    prisma.tournamentRegistration.findMany({ where, include: registrationInclude, orderBy: { submittedAt: "desc" }, skip: options.skip, take: options.pageSize }),
  ])
  return { items: registrations.map(serializeRegistration), pagination: pagination(options.page, options.pageSize, total) }
}

export async function removeTournamentRegistration(prisma: PrismaClient, officialAccountId: string, registrationId: string, reason: string) {
  const trimmedReason = reason.trim()
  if (!trimmedReason) throw new Error("Enter a reason so the coach can correct the entry")
  return prisma.$transaction(async tx => {
    const official = await tx.userAccount.findUnique({ where: { id: officialAccountId }, select: { fullName: true } })
    if (!official) throw new Error("Authenticated official not found")
    const registration = await tx.tournamentRegistration.findUnique({ where: { id: registrationId } })
    if (!registration) throw new Error("Registration not found")
    if (registration.status !== "APPROVED") throw new Error("Only active registrations can be removed")
    const ownTeam = await tx.teamMembership.findFirst({ where: { teamId: registration.teamId, accountId: officialAccountId, status: "ACTIVE" } })
    if (ownTeam) throw new Error("Another official must remove entries from your team")
    const now = new Date()
    await tx.tournamentRegistration.update({
      where: { id: registrationId },
      data: { status: "REMOVED", reviewedBy: officialAccountId, reviewedByName: official.fullName, reviewedAt: now, remarks: trimmedReason },
    })
    await tx.registrationRemovalHistory.create({ data: { registrationId, officialAccountId, officialName: official.fullName, reason: trimmedReason } })
    const updated = await tx.tournamentRegistration.findUniqueOrThrow({ where: { id: registrationId }, include: registrationInclude })
    return serializeRegistration(updated)
  })
}
