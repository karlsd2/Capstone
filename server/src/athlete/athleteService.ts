import type { Prisma, PrismaClient } from "@prisma/client"

type Database = PrismaClient | Prisma.TransactionClient
export type AthleteRequestDecision = "APPROVED" | "REJECTED"

const athleteRequestInclude = {
  athlete: {
    select: {
      id: true,
      fullName: true,
      email: true,
      athleteProfile: true,
    },
  },
  team: {
    include: {
      memberships: {
        where: { status: "ACTIVE" as const },
        include: { account: { select: { fullName: true, email: true } } },
      },
    },
  },
  reviewer: { select: { fullName: true, email: true } },
} satisfies Prisma.AthleteTeamRequestInclude

type RequestWithRelations = Prisma.AthleteTeamRequestGetPayload<{ include: typeof athleteRequestInclude }>

const rosterInclude = {
  athlete: {
    select: {
      id: true,
      fullName: true,
      email: true,
      athleteProfile: true,
    },
  },
  team: { select: { id: true, name: true, location: true } },
} satisfies Prisma.AthleteTeamMembershipInclude

const normalize = (value: string | undefined) => value?.trim() || null
const iso = (value: Date | null | undefined) => value ? value.toISOString() : undefined

function statusFromDb(status: "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN") {
  return status[0] + status.slice(1).toLowerCase()
}

function serializeProfile(profile: {
  id: string
  accountId: string
  birthdate: string | null
  gender: string | null
  phone: string | null
  address: string | null
  emergencyContact: string | null
  weightKg: string | null
  division: string | null
} | null | undefined) {
  if (!profile) return undefined
  return {
    id: profile.id,
    accountId: profile.accountId,
    birthdate: profile.birthdate ?? "",
    gender: profile.gender ?? "",
    phone: profile.phone ?? "",
    address: profile.address ?? "",
    emergencyContact: profile.emergencyContact ?? "",
    weightKg: profile.weightKg ?? "",
    division: profile.division ?? "",
  }
}

function teamCoach(team: RequestWithRelations["team"]) {
  const active = team.memberships.filter(member => member.status === "ACTIVE")
  const head = active.find(member => member.designation === "HEAD_COACH")
  return head ? { name: head.account.fullName, email: head.account.email } : { name: "Unassigned", email: "" }
}

function serializeRequest(request: RequestWithRelations) {
  return {
    id: request.id,
    teamId: request.teamId,
    status: statusFromDb(request.status),
    message: request.message ?? "",
    reviewerRemarks: request.reviewerRemarks ?? "",
    requestDate: request.createdAt.toISOString(),
    reviewedAt: iso(request.reviewedAt),
    reviewer: request.reviewer ? { name: request.reviewer.fullName, email: request.reviewer.email } : undefined,
    team: {
      id: request.team.id,
      name: request.team.name,
      location: request.team.location,
      headCoach: teamCoach(request.team),
    },
    athlete: {
      id: request.athlete.id,
      fullName: request.athlete.fullName,
      email: request.athlete.email,
      profile: serializeProfile(request.athlete.athleteProfile),
    },
  }
}

function serializeMembership(membership: Prisma.AthleteTeamMembershipGetPayload<{ include: typeof rosterInclude }>) {
  return {
    id: membership.id,
    teamId: membership.teamId,
    status: membership.status,
    joinedAt: membership.joinedAt.toISOString(),
    team: { id: membership.team.id, name: membership.team.name, location: membership.team.location },
    athlete: {
      id: membership.athlete.id,
      fullName: membership.athlete.fullName,
      email: membership.athlete.email,
      profile: serializeProfile(membership.athlete.athleteProfile),
    },
  }
}

export async function getAthleteWorkspace(prisma: Database, accountId: string) {
  const account = await prisma.userAccount.findUnique({
    where: { id: accountId },
    select: {
      id: true,
      email: true,
      fullName: true,
      athleteProfile: true,
      athleteJoinRequests: {
        include: athleteRequestInclude,
        orderBy: { createdAt: "desc" },
      },
      athleteMemberships: {
        where: { status: "ACTIVE" },
        include: rosterInclude,
        orderBy: { joinedAt: "desc" },
      },
    },
  })
  if (!account) throw new Error("Athlete account not found")
  return {
    account: { id: account.id, email: account.email, fullName: account.fullName },
    profile: serializeProfile(account.athleteProfile),
    requests: account.athleteJoinRequests.map(serializeRequest),
    memberships: account.athleteMemberships.map(serializeMembership),
  }
}

export async function updateAthleteProfile(prisma: Database, accountId: string, input: {
  fullName?: string; birthdate?: string; gender?: string; phone?: string; address?: string; emergencyContact?: string; weightKg?: string; division?: string
}) {
  if (input.fullName?.trim()) {
    await prisma.userAccount.update({ where: { id: accountId }, data: { fullName: input.fullName.trim() } })
  }
  const profile = await prisma.athleteProfile.upsert({
    where: { accountId },
    create: {
      accountId,
      birthdate: normalize(input.birthdate),
      gender: normalize(input.gender),
      phone: normalize(input.phone),
      address: normalize(input.address),
      emergencyContact: normalize(input.emergencyContact),
      weightKg: normalize(input.weightKg),
      division: normalize(input.division),
    },
    update: {
      birthdate: normalize(input.birthdate),
      gender: normalize(input.gender),
      phone: normalize(input.phone),
      address: normalize(input.address),
      emergencyContact: normalize(input.emergencyContact),
      weightKg: normalize(input.weightKg),
      division: normalize(input.division),
    },
  })
  return serializeProfile(profile)
}

export async function listAthleteRequests(prisma: Database, accountId: string) {
  const requests = await prisma.athleteTeamRequest.findMany({
    where: { athleteAccountId: accountId },
    include: athleteRequestInclude,
    orderBy: { createdAt: "desc" },
  })
  return requests.map(serializeRequest)
}

export async function createJoinRequest(prisma: PrismaClient, athleteAccountId: string, teamId: number, message?: string) {
  return prisma.$transaction(async tx => {
    const team = await tx.team.findUnique({ where: { id: teamId } })
    if (!team) throw new Error("Team not found")

    const existingMembership = await tx.athleteTeamMembership.findFirst({
      where: { athleteAccountId, status: "ACTIVE" },
    })
    if (existingMembership) {
      if (existingMembership.teamId === teamId) throw new Error("You are already a member of this team")
      throw new Error("You already belong to another team. Leave that team before requesting a new one.")
    }

    const existing = await tx.athleteTeamRequest.findUnique({
      where: { athleteAccountId_teamId: { athleteAccountId, teamId } },
    })
    if (existing?.status === "PENDING") throw new Error("You already have a pending request for this team")
    if (existing?.status === "APPROVED") throw new Error("You are already a member of this team")

    const request = existing
      ? await tx.athleteTeamRequest.update({
        where: { id: existing.id },
        data: { status: "PENDING", message: normalize(message), reviewerRemarks: null, reviewedBy: null, reviewedAt: null },
        include: athleteRequestInclude,
      })
      : await tx.athleteTeamRequest.create({
        data: { athleteAccountId, teamId, message: normalize(message) },
        include: athleteRequestInclude,
      })
    return serializeRequest(request)
  })
}

export async function withdrawJoinRequest(prisma: PrismaClient, accountId: string, requestId: string) {
  const request = await prisma.athleteTeamRequest.findUnique({ where: { id: requestId } })
  if (!request || request.athleteAccountId !== accountId) throw new Error("Join request not found")
  if (request.status !== "PENDING") throw new Error("Only pending requests can be withdrawn")
  const updated = await prisma.athleteTeamRequest.update({
    where: { id: requestId },
    data: { status: "WITHDRAWN", reviewerRemarks: null, reviewedBy: null, reviewedAt: null },
    include: athleteRequestInclude,
  })
  return serializeRequest(updated)
}

async function assertHeadCoach(prisma: Database, accountId: string, teamId: number) {
  const membership = await prisma.teamMembership.findFirst({
    where: { teamId, accountId, designation: "HEAD_COACH", status: "ACTIVE" },
  })
  if (!membership) throw new Error("Only the assigned Head Coach can review this team's join requests")
}

export async function listTeamJoinRequests(prisma: Database, accountId: string, teamId: number) {
  await assertHeadCoach(prisma, accountId, teamId)
  const requests = await prisma.athleteTeamRequest.findMany({
    where: { teamId },
    include: athleteRequestInclude,
    orderBy: { createdAt: "desc" },
  })
  return requests.map(serializeRequest)
}

export async function decideJoinRequest(prisma: PrismaClient, accountId: string, requestId: string, decision: AthleteRequestDecision, remarks?: string) {
  return prisma.$transaction(async tx => {
    const request = await tx.athleteTeamRequest.findUnique({
      where: { id: requestId },
      include: athleteRequestInclude,
    })
    if (!request) throw new Error("Join request not found")
    await assertHeadCoach(tx, accountId, request.teamId)
    if (request.status !== "PENDING") throw new Error("This join request is no longer pending")

    const now = new Date()
    if (decision === "APPROVED") {
      const otherMembership = await tx.athleteTeamMembership.findFirst({
        where: { athleteAccountId: request.athleteAccountId, status: "ACTIVE", NOT: { teamId: request.teamId } },
      })
      if (otherMembership) throw new Error("This athlete is already assigned to another team")

      const membership = await tx.athleteTeamMembership.findUnique({
        where: { athleteAccountId_teamId: { athleteAccountId: request.athleteAccountId, teamId: request.teamId } },
      })
      if (membership?.status === "ACTIVE") throw new Error("This athlete is already on the team")
      if (membership) {
        await tx.athleteTeamMembership.update({ where: { id: membership.id }, data: { status: "ACTIVE", joinedAt: now } })
      } else {
        await tx.athleteTeamMembership.create({ data: { athleteAccountId: request.athleteAccountId, teamId: request.teamId } })
      }
      await tx.athleteTeamRequest.updateMany({
        where: { athleteAccountId: request.athleteAccountId, status: "PENDING", NOT: { id: request.id } },
        data: { status: "REJECTED", reviewerRemarks: "Athlete joined another team.", reviewedBy: accountId, reviewedAt: now },
      })
    }

    const updated = await tx.athleteTeamRequest.update({
      where: { id: request.id },
      data: {
        status: decision,
        reviewerRemarks: normalize(remarks),
        reviewedBy: accountId,
        reviewedAt: now,
      },
      include: athleteRequestInclude,
    })
    return serializeRequest(updated)
  })
}

export async function listTeamRoster(prisma: Database, accountId: string, teamId: number) {
  const coach = await prisma.teamMembership.findFirst({
    where: { teamId, accountId, status: "ACTIVE", designation: { in: ["HEAD_COACH", "ASSISTANT_COACH"] } },
  })
  const athlete = await prisma.athleteTeamMembership.findFirst({ where: { teamId, athleteAccountId: accountId, status: "ACTIVE" } })
  if (!coach && !athlete) throw new Error("You are not assigned to this team")
  const roster = await prisma.athleteTeamMembership.findMany({
    where: { teamId, status: "ACTIVE" },
    include: rosterInclude,
    orderBy: { joinedAt: "asc" },
  })
  return roster.map(serializeMembership)
}
