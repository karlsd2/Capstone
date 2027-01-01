import type { Prisma, PrismaClient, TournamentStatus } from "@prisma/client"
import { pagination, type Pagination } from "../http/pagination.js"

type Database = PrismaClient | Prisma.TransactionClient

export type TournamentDivisionInput = {
  id: string
  event: "Kyorugi" | "Poomsae"
  age: string
  gender: string
  belt: string
  weight: string
}

export type TournamentInput = {
  id?: string
  name: string
  date: string
  endDate: string
  venue: string
  organizer?: string
  registrationName?: string
  registrationOpens?: string
  registrationDeadline?: string
  registrationClosedEarly?: boolean
  startsAt?: string
  endsAt?: string
  assignedOfficials?: string
  assignedResources?: string
  status: "Upcoming" | "Registration Open" | "Registration Closed" | "Ongoing" | "Completed" | "Cancelled"
  divisions: TournamentDivisionInput[]
}

const tournamentInclude = {
  divisions: { orderBy: { createdAt: "asc" as const } },
  registrations: { where: { status: "APPROVED" as const }, select: { teamId: true, athleteAccountId: true } },
} satisfies Prisma.TournamentInclude

type TournamentWithRelations = Prisma.TournamentGetPayload<{ include: typeof tournamentInclude }>

const statusMap: Record<TournamentInput["status"], TournamentStatus> = {
  Upcoming: "UPCOMING",
  "Registration Open": "REGISTRATION_OPEN",
  "Registration Closed": "REGISTRATION_CLOSED",
  Ongoing: "ONGOING",
  Completed: "COMPLETED",
  Cancelled: "CANCELLED",
}

const reverseStatus: Record<TournamentStatus, TournamentInput["status"]> = {
  UPCOMING: "Upcoming",
  REGISTRATION_OPEN: "Registration Open",
  REGISTRATION_CLOSED: "Registration Closed",
  ONGOING: "Ongoing",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
}

const clean = (value: string | undefined) => value?.trim() || null
const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase()

function validate(input: TournamentInput) {
  if (!input.name.trim() || !input.venue.trim()) throw new Error("Tournament name and venue are required")
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) throw new Error("Tournament dates must use YYYY-MM-DD")
  if (input.endDate < input.date) throw new Error("The tournament end date cannot be before its start date")
  if (!input.divisions.length) throw new Error("Add at least one competition division")
  const keys = input.divisions.map(item => {
    if (!item.id.trim() || !item.age.trim() || !item.gender.trim() || !item.belt.trim() || (item.event === "Kyorugi" && !item.weight.trim())) {
      throw new Error("Complete every required division field")
    }
    return [item.event, item.age.trim(), item.gender.trim(), item.belt.trim(), item.weight.trim()].join("|").toLowerCase()
  })
  if (new Set(keys).size !== keys.length) throw new Error("Two divisions match. Change their categories or remove the duplicate")
  const registrationOpens = input.registrationOpens?.trim()
  const registrationDeadline = input.registrationDeadline?.trim()
  if (registrationOpens && registrationDeadline && registrationDeadline < registrationOpens) {
    throw new Error("The registration deadline cannot be before registration opens")
  }
  const competitionStart = `${input.date}T${input.startsAt?.trim() || "00:00"}`
  if (registrationDeadline && registrationDeadline >= competitionStart) {
    throw new Error("The registration deadline must be before the tournament starts")
  }
}

function serializeTournament(tournament: TournamentWithRelations) {
  return {
    id: tournament.id,
    name: tournament.name,
    date: tournament.date,
    endDate: tournament.endDate,
    venue: tournament.venue,
    organizer: tournament.organizer,
    registrationName: tournament.registrationName ?? undefined,
    registrationOpens: tournament.registrationOpens ?? undefined,
    registrationDeadline: tournament.registrationDeadline ?? undefined,
    registrationClosedEarly: tournament.registrationClosedEarly,
    startsAt: tournament.startsAt ?? undefined,
    endsAt: tournament.endsAt ?? undefined,
    assignedOfficials: tournament.assignedOfficials ?? undefined,
    assignedResources: tournament.assignedResources ?? undefined,
    status: reverseStatus[tournament.status],
    teams: new Set(tournament.registrations.map(item => item.teamId)).size,
    athletes: new Set(tournament.registrations.map(item => item.athleteAccountId)).size,
    divisions: tournament.divisions.map(division => ({
      id: division.id,
      event: division.event,
      age: division.age,
      gender: division.gender,
      belt: division.belt,
      weight: division.weight,
    })),
  }
}

function createData(input: TournamentInput, organizer: { id: string; fullName: string }) {
  return {
    id: input.id?.trim() || `${normalizeName(input.name).replace(/[^a-z0-9]+/g, "-")}-${input.date}`.slice(0, 120),
    name: input.name.trim(),
    normalizedName: normalizeName(input.name),
    date: input.date,
    endDate: input.endDate,
    venue: input.venue.trim(),
    organizer: organizer.fullName,
    organizerAccountId: organizer.id,
    registrationName: clean(input.registrationName),
    registrationOpens: clean(input.registrationOpens),
    registrationDeadline: clean(input.registrationDeadline),
    registrationClosedEarly: Boolean(input.registrationClosedEarly),
    startsAt: clean(input.startsAt),
    endsAt: clean(input.endsAt),
    assignedOfficials: clean(input.assignedOfficials),
    assignedResources: clean(input.assignedResources),
    status: statusMap[input.status],
  }
}

async function saveDivisions(tx: Prisma.TransactionClient, tournamentId: string, divisions: TournamentDivisionInput[]) {
  const ids = divisions.map(item => item.id.trim())
  await tx.tournamentDivision.deleteMany({ where: { tournamentId, id: { notIn: ids } } })
  for (const division of divisions) {
    await tx.tournamentDivision.upsert({
      where: { id: division.id.trim() },
      update: { event: division.event, age: division.age.trim(), gender: division.gender.trim(), belt: division.belt.trim(), weight: division.weight.trim() },
      create: { id: division.id.trim(), tournamentId, event: division.event, age: division.age.trim(), gender: division.gender.trim(), belt: division.belt.trim(), weight: division.weight.trim() },
    })
  }
}

export async function listTournaments(prisma: Database, options: Pagination & { status?: string; search?: string }) {
  const search = options.search?.trim()
  const statuses = ["UPCOMING", "REGISTRATION_OPEN", "REGISTRATION_CLOSED", "ONGOING", "COMPLETED", "CANCELLED"] as const
  const status = options.status && statuses.includes(options.status as typeof statuses[number]) ? options.status as typeof statuses[number] : undefined
  const where: Prisma.TournamentWhereInput = {
    status,
    OR: search ? [
      { name: { contains: search, mode: "insensitive" } },
      { venue: { contains: search, mode: "insensitive" } },
      { organizer: { contains: search, mode: "insensitive" } },
    ] : undefined,
  }
  const [total, tournaments] = await Promise.all([
    prisma.tournament.count({ where }),
    prisma.tournament.findMany({ where, include: tournamentInclude, orderBy: [{ date: "asc" }, { name: "asc" }], skip: options.skip, take: options.pageSize }),
  ])
  return { items: tournaments.map(serializeTournament), pagination: pagination(options.page, options.pageSize, total) }
}

export async function getTournament(prisma: Database, id: string) {
  const tournament = await prisma.tournament.findUnique({ where: { id }, include: tournamentInclude })
  return tournament ? serializeTournament(tournament) : null
}

export async function createTournament(prisma: PrismaClient, input: TournamentInput, organizerAccountId: string) {
  validate(input)
  const organizer = await prisma.userAccount.findUnique({ where: { id: organizerAccountId }, select: { id: true, fullName: true } })
  if (!organizer) throw new Error("Authenticated official not found")
  return prisma.$transaction(async tx => {
    const data = createData(input, organizer)
    const existing = await tx.tournament.findFirst({ where: { OR: [{ id: data.id }, { normalizedName: data.normalizedName }] } })
    if (existing) throw new Error("A tournament with this id or name already exists")
    const tournament = await tx.tournament.create({ data: { ...data, divisions: { create: input.divisions.map(division => ({ id: division.id.trim(), event: division.event, age: division.age.trim(), gender: division.gender.trim(), belt: division.belt.trim(), weight: division.weight.trim() })) } }, include: tournamentInclude })
    return serializeTournament(tournament)
  })
}

export async function updateTournament(prisma: PrismaClient, id: string, input: TournamentInput, organizerAccountId: string) {
  validate(input)
  const organizer = await prisma.userAccount.findUnique({ where: { id: organizerAccountId }, select: { id: true, fullName: true } })
  if (!organizer) throw new Error("Authenticated official not found")
  return prisma.$transaction(async tx => {
    const existing = await tx.tournament.findUnique({ where: { id } })
    if (!existing) throw new Error("Tournament not found")
    const data = createData({ ...input, id }, organizer)
    const duplicate = await tx.tournament.findFirst({ where: { normalizedName: data.normalizedName, NOT: { id } } })
    if (duplicate) throw new Error("A tournament with this name already exists")
    await tx.tournament.update({ where: { id }, data })
    await saveDivisions(tx, id, input.divisions)
    const tournament = await tx.tournament.findUniqueOrThrow({ where: { id }, include: tournamentInclude })
    return serializeTournament(tournament)
  })
}

export async function assertTournamentRegistrationOpen(prisma: Database, id: string) {
  const tournament = await prisma.tournament.findUnique({ where: { id }, select: { id: true, name: true, status: true, date: true, startsAt: true, registrationOpens: true, registrationDeadline: true, registrationClosedEarly: true } })
  if (!tournament) throw new Error("Tournament not found")
  if (tournament.status !== "REGISTRATION_OPEN") throw new Error("Registration is closed for this tournament")
  if (tournament.registrationClosedEarly) throw new Error("Registration was closed early for this tournament")
  const now = Date.now()
  const toPht = (value: string | null) => value ? new Date(`${value.length === 10 ? `${value}T00:00` : value}:00+08:00`).getTime() : undefined
  const opens = toPht(tournament.registrationOpens)
  const deadline = toPht(tournament.registrationDeadline)
  const competition = toPht(`${tournament.date}T${tournament.startsAt || "00:00"}`)
  if (opens !== undefined && Number.isFinite(opens) && now < opens) throw new Error("Registration has not opened for this tournament")
  if (deadline !== undefined && Number.isFinite(deadline) && now > deadline) throw new Error("Registration deadline has passed for this tournament")
  if (competition !== undefined && Number.isFinite(competition) && now >= competition) throw new Error("Registration is closed because the tournament has started")
  return tournament
}
