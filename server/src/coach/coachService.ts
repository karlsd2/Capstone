import argon2 from "argon2"
import type { Prisma, PrismaClient } from "@prisma/client"
import { pagination, type Pagination } from "../http/pagination.js"

export type ApiApplicationStatus = "Pending Verification" | "Under Review" | "Requires Correction" | "Approved" | "Rejected"
export type ApiDesignation = "Head Coach" | "Assistant Coach"
export type ApiTeamType = "existing" | "new"
export type DecisionStatus = Exclude<ApiApplicationStatus, "Pending Verification">

type Database = PrismaClient | Prisma.TransactionClient

const statusToDb: Record<ApiApplicationStatus, "PENDING_VERIFICATION" | "UNDER_REVIEW" | "REQUIRES_CORRECTION" | "APPROVED" | "REJECTED"> = {
  "Pending Verification": "PENDING_VERIFICATION",
  "Under Review": "UNDER_REVIEW",
  "Requires Correction": "REQUIRES_CORRECTION",
  Approved: "APPROVED",
  Rejected: "REJECTED",
}

const statusFromDb: Record<keyof typeof statusToDb extends never ? never : (typeof statusToDb)[keyof typeof statusToDb], ApiApplicationStatus> = {
  PENDING_VERIFICATION: "Pending Verification",
  UNDER_REVIEW: "Under Review",
  REQUIRES_CORRECTION: "Requires Correction",
  APPROVED: "Approved",
  REJECTED: "Rejected",
}

const designationToDb: Record<ApiDesignation, "HEAD_COACH" | "ASSISTANT_COACH"> = {
  "Head Coach": "HEAD_COACH",
  "Assistant Coach": "ASSISTANT_COACH",
}

const designationFromDb = (value: "HEAD_COACH" | "ASSISTANT_COACH"): ApiDesignation =>
  value === "HEAD_COACH" ? "Head Coach" : "Assistant Coach"

const normalize = (value: string) => value.trim().replace(/\s+/g, " ")
const normalizeKey = (value: string) => normalize(value).toLowerCase()
const iso = (value: Date) => value.toISOString()

function serializeApplication(application: Prisma.CoachApplicationGetPayload<{ include: { history: true } }>) {
  return {
    id: application.id,
    reference: application.reference,
    submittedAt: iso(application.submittedAt),
    updatedAt: iso(application.updatedAt),
    status: statusFromDb[application.status],
    fullName: application.fullName,
    email: application.email,
    contact: application.contact,
    address: application.address,
    licenseNumber: application.licenseNumber,
    issuingOrganization: application.issuingOrganization,
    expirationDate: application.expirationDate ?? "",
    experience: application.experience,
    certificate: { name: application.certificateName, size: application.certificateSize, type: application.certificateType },
    designation: designationFromDb(application.designation),
    teamType: application.teamType === "NEW" ? "new" : "existing",
    teamName: application.teamName,
    teamLocation: application.teamLocation,
    affiliationDocument: {
      name: application.affiliationDocumentName,
      size: application.affiliationDocumentSize,
      type: application.affiliationDocumentType,
    },
    administratorRemarks: application.administratorRemarks,
    notification: application.notification ?? undefined,
    history: application.history.map(entry => ({
      status: statusFromDb[entry.status],
      date: iso(entry.createdAt),
      actor: entry.actor,
      remarks: entry.remarks ?? undefined,
    })),
    accountId: application.accountId,
    teamId: application.teamId,
  }
}

type TeamWithMemberships = Prisma.TeamGetPayload<{
  include: {
    memberships: { include: { account: { select: { fullName: true, email: true } } } }
    athleteMemberships: { select: { id: true, status: true } }
  }
}>

export function serializeTeam(team: TeamWithMemberships) {
  const active = team.memberships.filter(member => member.status === "ACTIVE")
  const head = active.find(member => member.designation === "HEAD_COACH")
  return {
    id: team.id,
    name: team.name,
    location: team.location,
    description: team.description ?? undefined,
    contactEmail: team.contactEmail ?? undefined,
    phone: team.phone ?? undefined,
    headCoach: head ? { name: head.account.fullName, email: head.account.email } : { name: "Unassigned", email: "" },
    assistants: active.filter(member => member.designation === "ASSISTANT_COACH")
      .map(member => ({ name: member.account.fullName, email: member.account.email })),
    athletes: team.athleteMemberships?.filter(member => member.status === "ACTIVE").length ?? 0,
    tournaments: 0,
    wins: 0,
    losses: 0,
    gold: 0,
    silver: 0,
    bronze: 0,
  }
}

const teamInclude = {
  memberships: { where: { status: "ACTIVE" as const }, include: { account: { select: { fullName: true, email: true } } } },
  athleteMemberships: { where: { status: "ACTIVE" as const }, select: { id: true, status: true } },
} satisfies Prisma.TeamInclude

export async function listTeams(prisma: Database, options: Pagination & { search?: string }) {
  const search = options.search?.trim()
  const where: Prisma.TeamWhereInput = search ? {
    OR: [
      { name: { contains: search, mode: "insensitive" } },
      { location: { contains: search, mode: "insensitive" } },
      { memberships: { some: { account: { fullName: { contains: search, mode: "insensitive" } }, status: "ACTIVE" } } },
    ],
  } : {}
  const [total, teams] = await Promise.all([
    prisma.team.count({ where }),
    prisma.team.findMany({ where, include: teamInclude, orderBy: { name: "asc" }, skip: options.skip, take: options.pageSize }),
  ])
  return { items: teams.map(serializeTeam), pagination: pagination(options.page, options.pageSize, total) }
}

export async function getTeam(prisma: Database, id: number) {
  const team = await prisma.team.findUnique({ where: { id }, include: teamInclude })
  return team ? serializeTeam(team) : null
}

export async function createTeam(prisma: Database, input: { name: string; location: string; description?: string; contactEmail?: string; phone?: string }, accountId: string) {
  const name = normalize(input.name)
  const existing = await prisma.team.findUnique({ where: { normalizedName: normalizeKey(name) } })
  if (existing) throw new Error("A team with this name already exists")

  const team = await prisma.team.create({
    data: {
      name,
      normalizedName: normalizeKey(name),
      location: normalize(input.location),
      description: input.description?.trim() || undefined,
      contactEmail: input.contactEmail?.trim().toLowerCase() || undefined,
      phone: input.phone?.trim() || undefined,
      memberships: { create: { accountId, designation: "HEAD_COACH", status: "ACTIVE" } },
    },
    include: teamInclude,
  })
  return serializeTeam(team)
}

export async function updateTeam(prisma: PrismaClient, id: number, input: { name: string; location: string; description?: string; contactEmail?: string; phone?: string }, accountId: string) {
  const current = await prisma.team.findUnique({ where: { id }, include: { memberships: true } })
  if (!current) throw new Error("Team not found")
  const headMembership = current.memberships.find(member => member.accountId === accountId && member.designation === "HEAD_COACH" && member.status === "ACTIVE")
  if (!headMembership) throw new Error("Only the assigned Head Coach can manage this team")
  const name = normalize(input.name)
  const duplicate = await prisma.team.findFirst({ where: { normalizedName: normalizeKey(name), NOT: { id } } })
  if (duplicate) throw new Error("A team with this name already exists")
  const team = await prisma.team.update({
    where: { id },
    data: {
      name, normalizedName: normalizeKey(name), location: normalize(input.location),
      description: input.description?.trim() || null, contactEmail: input.contactEmail?.trim().toLowerCase() || null, phone: input.phone?.trim() || null,
    },
    include: teamInclude,
  })
  return serializeTeam(team)
}

export async function createApplication(prisma: Database, input: {
  fullName: string; email: string; contact: string; address: string; licenseNumber: string;
  issuingOrganization: string; expirationDate?: string; experience: string;
  certificate: { name: string; size: number; type: string };
  designation: ApiDesignation; teamType: ApiTeamType; teamName: string; teamLocation: string;
  affiliationDocument: { name: string; size: number; type: string }; password: string;
}) {
  const email = input.email.trim().toLowerCase()
  const teamName = normalize(input.teamName)
  const designation = designationToDb[input.designation]
  const teamType = input.teamType === "new" ? "NEW" : "EXISTING"

  if (teamType === "NEW" && designation !== "HEAD_COACH") {
    throw new Error("A proposed new team must be submitted by a Head Coach")
  }
  const activeAccount = await prisma.userAccount.findUnique({ where: { email }, include: { teamMemberships: true } })
  const existingTeam = await prisma.team.findUnique({ where: { normalizedName: normalizeKey(teamName) } })
  if (teamType === "NEW" && existingTeam) throw new Error("A team with this name already exists")
  if (teamType === "EXISTING" && !existingTeam) throw new Error("Select a registered team")
  if (existingTeam && activeAccount?.teamMemberships.some(member => member.teamId === existingTeam.id && member.status === "ACTIVE")) {
    throw new Error("This coach is already assigned to the selected team")
  }

  const duplicate = await prisma.coachApplication.findFirst({
    where: { email, status: { in: ["PENDING_VERIFICATION", "UNDER_REVIEW", "REQUIRES_CORRECTION"] } },
  })
  if (duplicate) throw new Error("This email already has an application awaiting a decision")

  const sequence = (await prisma.coachApplication.count()) + 1001
  const application = await prisma.coachApplication.create({
    data: {
      reference: `CA-${new Date().getFullYear()}-${sequence}`,
      fullName: normalize(input.fullName), email, contact: input.contact.trim(), address: input.address.trim(),
      licenseNumber: input.licenseNumber.trim(), issuingOrganization: input.issuingOrganization.trim(),
      expirationDate: input.expirationDate?.trim() || null, experience: input.experience.trim(),
      certificateName: input.certificate.name, certificateSize: input.certificate.size, certificateType: input.certificate.type,
      designation, teamType, teamName, teamLocation: normalize(input.teamLocation),
      affiliationDocumentName: input.affiliationDocument.name, affiliationDocumentSize: input.affiliationDocument.size,
      affiliationDocumentType: input.affiliationDocument.type,
      passwordHash: await argon2.hash(input.password, { type: argon2.argon2id }),
      accountId: activeAccount?.id,
      history: { create: { status: "PENDING_VERIFICATION", actor: "Applicant" } },
    },
    include: { history: true },
  })
  return serializeApplication(application)
}

export async function getApplicationStatus(prisma: Database, input: { reference: string; email: string; password: string }) {
  const application = await prisma.coachApplication.findFirst({
    where: { reference: input.reference.trim().toUpperCase(), email: input.email.trim().toLowerCase() },
    include: { history: { orderBy: { createdAt: "asc" } } },
  })
  if (!application || !application.passwordHash || !(await argon2.verify(application.passwordHash, input.password))) {
    throw new Error("Check your reference, email, and application password")
  }
  return serializeApplication(application)
}

export async function resubmitApplication(prisma: PrismaClient, id: string, input: {
  fullName: string; email: string; contact: string; address: string; licenseNumber: string;
  issuingOrganization: string; expirationDate?: string; experience: string;
  certificate: { name: string; size: number; type: string }; designation: ApiDesignation;
  teamType: ApiTeamType; teamName: string; teamLocation: string;
  affiliationDocument: { name: string; size: number; type: string }; password: string;
}) {
  return prisma.$transaction(async tx => {
    const existing = await tx.coachApplication.findUnique({ where: { id }, include: { history: { orderBy: { createdAt: "asc" } } } })
    if (!existing || existing.status !== "REQUIRES_CORRECTION") throw new Error("This application is not available for correction")
    if (existing.email !== input.email.trim().toLowerCase()) throw new Error("Use the original application email")
    if (!existing.passwordHash || !(await argon2.verify(existing.passwordHash, input.password))) throw new Error("Enter the current application password")
    const teamName = normalize(input.teamName)
    const teamType = input.teamType === "new" ? "NEW" : "EXISTING"
    const designation = designationToDb[input.designation]
    const team = await tx.team.findUnique({ where: { normalizedName: normalizeKey(teamName) } })
    if (teamType === "NEW" && team) throw new Error("A team with this name already exists")
    if (teamType === "EXISTING" && !team) throw new Error("Select a registered team")
    if (teamType === "NEW" && designation !== "HEAD_COACH") throw new Error("A proposed new team must be submitted by a Head Coach")

    const updated = await tx.coachApplication.update({
      where: { id },
      data: {
        fullName: normalize(input.fullName), contact: input.contact.trim(), address: input.address.trim(),
        licenseNumber: input.licenseNumber.trim(), issuingOrganization: input.issuingOrganization.trim(),
        expirationDate: input.expirationDate?.trim() || null, experience: input.experience.trim(),
        certificateName: input.certificate.name, certificateSize: input.certificate.size, certificateType: input.certificate.type,
        designation, teamType, teamName, teamLocation: normalize(input.teamLocation),
        affiliationDocumentName: input.affiliationDocument.name, affiliationDocumentSize: input.affiliationDocument.size,
        affiliationDocumentType: input.affiliationDocument.type,
        passwordHash: await argon2.hash(input.password, { type: argon2.argon2id }),
        status: "PENDING_VERIFICATION", administratorRemarks: "",
        notification: "Your corrected application was resubmitted and is awaiting verification.",
        teamId: team?.id ?? null,
        history: { create: { status: "PENDING_VERIFICATION", actor: "Applicant", remarks: "Corrected documents resubmitted." } },
      },
      include: { history: { orderBy: { createdAt: "asc" } } },
    })
    return serializeApplication(updated)
  })
}

export async function listApplications(prisma: Database, options: Pagination & { status?: string; search?: string }) {
  const search = options.search?.trim()
  const statuses = ["PENDING_VERIFICATION", "UNDER_REVIEW", "REQUIRES_CORRECTION", "APPROVED", "REJECTED"] as const
  const status = options.status && statuses.includes(options.status as typeof statuses[number]) ? options.status as typeof statuses[number] : undefined
  const where: Prisma.CoachApplicationWhereInput = {
    status,
    OR: search ? [
      { fullName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { reference: { contains: search, mode: "insensitive" } },
      { teamName: { contains: search, mode: "insensitive" } },
    ] : undefined,
  }
  const [total, applications] = await Promise.all([
    prisma.coachApplication.count({ where }),
    prisma.coachApplication.findMany({ where, include: { history: { orderBy: { createdAt: "asc" } } }, orderBy: { submittedAt: "desc" }, skip: options.skip, take: options.pageSize }),
  ])
  return { items: applications.map(serializeApplication), pagination: pagination(options.page, options.pageSize, total) }
}

export async function decideApplication(prisma: PrismaClient, id: string, input: { status: DecisionStatus; remarks?: string }, actor: string) {
  return prisma.$transaction(async tx => {
    const application = await tx.coachApplication.findUnique({ where: { id }, include: { history: { orderBy: { createdAt: "asc" } } } })
    if (!application) throw new Error("Coach application not found")
    if (!["PENDING_VERIFICATION", "UNDER_REVIEW"].includes(application.status)) throw new Error("This application is no longer awaiting a decision")

    const nextDbStatus = statusToDb[input.status]
    const remarks = input.remarks?.trim() ?? ""
    let accountId = application.accountId
    let teamId = application.teamId
    let teamAction = ""

    if (input.status === "Approved") {
      const normalizedName = normalizeKey(application.teamName)
      let team = application.teamType === "NEW"
        ? await tx.team.findUnique({ where: { normalizedName }, include: { memberships: { include: { account: { select: { fullName: true } } } } } })
        : await tx.team.findUnique({ where: { normalizedName }, include: { memberships: { include: { account: { select: { fullName: true } } } } } })
      if (application.teamType === "NEW" && team) throw new Error("A team with this name already exists")
      if (application.teamType === "EXISTING" && !team) throw new Error("The selected team no longer exists")
      if (!team) {
        team = await tx.team.create({
          data: { name: normalize(application.teamName), normalizedName, location: normalize(application.teamLocation) },
          include: { memberships: { include: { account: { select: { fullName: true } } } } },
        })
        teamAction = `Team ${team.name} created and ${application.fullName} assigned as Head Coach.`
      }

      const existingHead = team.memberships.find(member => member.status === "ACTIVE" && member.designation === "HEAD_COACH")
      const existingAccount = await tx.userAccount.findUnique({ where: { email: application.email } })
      if (application.designation === "HEAD_COACH" && existingHead && existingHead.accountId !== existingAccount?.id) {
        throw new Error(`This team already has a Head Coach (${existingHead.account.fullName})`)
      }
      if (existingAccount?.status === "SUSPENDED") throw new Error("The applicant account is suspended")

      const account = existingAccount ?? await tx.userAccount.create({
        data: {
          email: application.email,
          fullName: application.fullName,
          passwordHash: application.passwordHash ?? await argon2.hash(crypto.randomUUID(), { type: argon2.argon2id }),
          roles: { create: { role: application.designation } },
        },
      })
      accountId = account.id
      await tx.roleAssignment.upsert({
        where: { accountId_role: { accountId: account.id, role: application.designation } },
        update: {}, create: { accountId: account.id, role: application.designation },
      })
      const existingMembership = team.memberships.find(member => member.accountId === account.id)
      if (existingMembership?.status === "ACTIVE") throw new Error("This coach is already assigned to the selected team")
      if (existingMembership) {
        await tx.teamMembership.update({ where: { id: existingMembership.id }, data: { status: "ACTIVE", designation: application.designation } })
      } else {
        await tx.teamMembership.create({ data: { teamId: team.id, accountId: account.id, designation: application.designation } })
      }
      teamId = team.id
      if (!teamAction) teamAction = `${application.fullName} assigned to existing team ${team.name} as ${designationFromDb(application.designation)}.`
    }

    const notification = input.status === "Approved"
      ? application.designation === "ASSISTANT_COACH"
        ? `Your Assistant Coach application was approved. You are now assigned to ${application.teamName}.`
        : application.teamType === "NEW"
          ? `Your Head Coach application was approved. ${application.teamName} was created and assigned to you.`
          : "Your Head Coach application was approved. Your Coach account is now active."
      : input.status === "Requires Correction"
        ? "Your application requires corrections. Review the official remarks and resubmit."
        : input.status === "Rejected" ? "Your coach application was not approved. Review the official remarks for details." : "Your coach application is under review."
    const updated = await tx.coachApplication.update({
      where: { id },
      data: {
        status: nextDbStatus,
        administratorRemarks: remarks,
        notification,
        accountId,
        teamId,
        history: { create: { status: nextDbStatus, actor, remarks: remarks || teamAction || undefined } },
      },
      include: { history: { orderBy: { createdAt: "asc" } } },
    })
    const refreshedTeam = teamId
      ? await tx.team.findUnique({ where: { id: teamId }, include: teamInclude })
      : null
    return { application: serializeApplication(updated), team: refreshedTeam ? serializeTeam(refreshedTeam) : undefined, teamId, teamAction }
  })
}
