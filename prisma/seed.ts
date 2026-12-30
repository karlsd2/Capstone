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
  { email: "a.villanueva@tkdv.ph", fullName: "Ana Villanueva", roles: ["HEAD_COACH"] },
  { email: "r.flores@tkdv.ph", fullName: "Roberto Flores", roles: ["HEAD_COACH"] },
  { email: "e.santos@tkdv.ph", fullName: "Eduardo Santos", roles: ["HEAD_COACH"] },
  { email: "c.reyes@tkdv.ph", fullName: "Carla Reyes", roles: ["HEAD_COACH"] },
  { email: "l.soriano@tkdv.ph", fullName: "Luis Soriano", roles: ["ASSISTANT_COACH"] },
  { email: "m.ramos@tkdv.ph", fullName: "Mia Ramos", roles: ["ASSISTANT_COACH"] },
]

const demoTeams = [
  { name: "Naga TKD Academy", location: "Naga City, Camarines Sur", head: "m.gonzales@tkdv.ph", assistants: ["i.lopez@tkdv.ph"] },
  { name: "CamSur TKD Club", location: "Pili, Camarines Sur", head: "r.delacruz@tkdv.ph", assistants: [] },
  { name: "Legazpi City TKD", location: "Legazpi City, Albay", head: "a.villanueva@tkdv.ph", assistants: [] },
  { name: "Sorsogon TKD", location: "Sorsogon City", head: "r.flores@tkdv.ph", assistants: [] },
  { name: "Bicol Warriors TKD", location: "Daet, Camarines Norte", head: "e.santos@tkdv.ph", assistants: [] },
  { name: "Albay TKD Academy", location: "Legazpi City, Albay", head: "c.reyes@tkdv.ph", assistants: [] },
]

const demoApplications = [
  {
    reference: "CA-2026-1001", status: "APPROVED" as const, fullName: "Marites Gonzales", email: "m.gonzales@tkdv.ph",
    contact: "+63 917 586 4312", address: "Naga City, Camarines Sur", licenseNumber: "NCC-2048",
    issuingOrganization: "Philippine Taekwondo Association", expirationDate: "2027-12-31", experience: "Eight years coaching regional Kyorugi athletes.",
    designation: "HEAD_COACH" as const, teamType: "EXISTING" as const, teamName: "Naga TKD Academy", teamLocation: "Naga City, Camarines Sur",
    certificateName: "coaching-certificate.pdf", certificateSize: 842000, certificateType: "application/pdf",
    affiliationDocumentName: "team-endorsement.pdf", affiliationDocumentSize: 424000, affiliationDocumentType: "application/pdf",
    administratorRemarks: "", notification: "Your Head Coach application was approved. Your Coach account is now active.",
  },
  {
    reference: "CA-2026-1002", status: "UNDER_REVIEW" as const, fullName: "Celia Fernandez", email: "celia.fernandez@email.com",
    contact: "+63 918 440 1182", address: "Iriga City, Camarines Sur", licenseNumber: "NCC-1971",
    issuingOrganization: "Philippine Taekwondo Association", expirationDate: "2027-03-31", experience: "Five years coaching junior Poomsae competitors.",
    designation: "HEAD_COACH" as const, teamType: "NEW" as const, teamName: "Iriga Elite Taekwondo", teamLocation: "Iriga City, Camarines Sur",
    certificateName: "ncc-1971.pdf", certificateSize: 712000, certificateType: "application/pdf",
    affiliationDocumentName: "club-registration.pdf", affiliationDocumentSize: 506000, affiliationDocumentType: "application/pdf",
    administratorRemarks: "Credentials assigned for validation.", notification: "Your coach application is under review.",
  },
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

for (const team of demoTeams) {
  const savedTeam = await prisma.team.upsert({
    where: { normalizedName: team.name.toLowerCase() },
    update: { name: team.name, location: team.location },
    create: { name: team.name, normalizedName: team.name.toLowerCase(), location: team.location },
  })
  for (const [email, designation] of [[team.head, "HEAD_COACH"], ...team.assistants.map(email => [email, "ASSISTANT_COACH"])] as Array<[string, "HEAD_COACH" | "ASSISTANT_COACH"]>) {
    const account = await prisma.userAccount.findUnique({ where: { email } })
    if (!account) continue
    await prisma.roleAssignment.upsert({
      where: { accountId_role: { accountId: account.id, role: designation } },
      update: {}, create: { accountId: account.id, role: designation },
    })
    await prisma.teamMembership.upsert({
      where: { teamId_accountId: { teamId: savedTeam.id, accountId: account.id } },
      update: { designation, status: "ACTIVE" },
      create: { teamId: savedTeam.id, accountId: account.id, designation, status: "ACTIVE" },
    })
  }
}

const demoOfficial = await prisma.userAccount.findUnique({ where: { email: "elena.navarro@tkdv.ph" } })
const demoTournaments = [
  {
    id: "pili-2026", name: "CamSur Year-End Taekwondo Cup", date: "2026-12-27", endDate: "2026-12-27",
    venue: "CamSur Sports Complex, Pili", status: "REGISTRATION_CLOSED" as const,
    registrationOpens: "2026-12-01T09:00", registrationDeadline: "2026-12-19T23:59",
  },
  {
    id: "naga-2027", name: "Naga City New Year Invitational", date: "2027-01-24", endDate: "2027-01-24",
    venue: "Naga City Coliseum", status: "REGISTRATION_OPEN" as const,
    registrationOpens: "2026-12-01T09:00", registrationDeadline: "2027-01-17T23:59",
  },
  {
    id: "daet-2027", name: "Camarines Norte Junior and Cadet Cup", date: "2027-02-20", endDate: "2027-02-20",
    venue: "Provincial Capitol Gymnasium, Daet", status: "UPCOMING" as const,
  },
  {
    id: "legazpi-2026", name: "Bicol Interclub Championships", date: "2026-11-22", endDate: "2026-11-22",
    venue: "Legazpi City Convention Center", status: "COMPLETED" as const,
  },
  {
    id: "sorsogon-2026", name: "Sorsogon Taekwondo Open", date: "2026-10-18", endDate: "2026-10-18",
    venue: "Provincial Gymnasium, Sorsogon City", status: "COMPLETED" as const,
  },
]
const standardDivisions = [
  { id: "lightweight", event: "Kyorugi", age: "Senior (18-30)", gender: "Male", belt: "Red Belt", weight: "Above 63 kg to 68 kg" },
  { id: "junior", event: "Kyorugi", age: "Junior (15-17)", gender: "Female", belt: "Red Belt", weight: "Above 42 kg to 44 kg" },
  { id: "cadet", event: "Kyorugi", age: "Cadet (12-14)", gender: "Male", belt: "Blue Belt", weight: "Above 41 kg to 45 kg" },
  { id: "featherweight", event: "Kyorugi", age: "Senior (18-30)", gender: "Female", belt: "1st Dan Black Belt", weight: "Above 53 kg to 57 kg" },
  { id: "forms", event: "Poomsae", age: "Senior (18-30)", gender: "Female", belt: "1st Dan Black Belt", weight: "" },
] as const
for (const tournament of demoTournaments) {
  const savedTournament = await prisma.tournament.upsert({
    where: { id: tournament.id },
    update: {},
    create: {
      ...tournament,
      organizer: demoOfficial?.fullName ?? "Elena Navarro",
      organizerAccountId: demoOfficial?.id,
      startsAt: "09:00",
      endsAt: "17:00",
      assignedOfficials: demoOfficial?.fullName ?? "Elena Navarro",
      assignedResources: "Two competition areas, electronic scoring and medical station",
      normalizedName: tournament.name.toLowerCase(),
      divisions: { create: standardDivisions
        .filter(division => tournament.id === "daet-2027" ? ["junior", "cadet"].includes(division.id) : true)
        .map(division => ({ ...division, id: `${tournament.id}-${division.id}` })) },
    },
  })
  const divisions = standardDivisions.filter(division => tournament.id === "daet-2027" ? ["junior", "cadet"].includes(division.id) : true)
  for (const division of divisions) {
    await prisma.tournamentDivision.upsert({
      where: { id: `${savedTournament.id}-${division.id}` },
      update: {},
      create: { ...division, id: `${savedTournament.id}-${division.id}`, tournamentId: savedTournament.id },
    })
  }
  await prisma.tournamentRegistration.updateMany({
    where: { tournamentId: tournament.id, tournamentDbId: null },
    data: { tournamentDbId: savedTournament.id },
  })
}

// The demo athlete starts with a verified profile and an approved team
// membership so the My Team, roster, and competition views are immediately
// useful after signing in. New athletes still use the join-request workflow.
const demoAthlete = await prisma.userAccount.findUniqueOrThrow({ where: { email: "p.santos@tkdv.ph" } })
const demoAthleteTeam = await prisma.team.findUniqueOrThrow({ where: { normalizedName: "naga tkd academy" } })
const demoHeadCoach = await prisma.userAccount.findUniqueOrThrow({ where: { email: "m.gonzales@tkdv.ph" } })
await prisma.athleteProfile.upsert({
  where: { accountId: demoAthlete.id },
  update: { birthdate: "2004-05-12", gender: "Male", phone: "+63 917 000 1122", address: "Naga City, Camarines Sur", weightKg: "67", division: "Kyorugi – Senior Male · -68kg" },
  create: { accountId: demoAthlete.id, birthdate: "2004-05-12", gender: "Male", phone: "+63 917 000 1122", address: "Naga City, Camarines Sur", weightKg: "67", division: "Kyorugi – Senior Male · -68kg" },
})
const demoRequest = await prisma.athleteTeamRequest.upsert({
  where: { athleteAccountId_teamId: { athleteAccountId: demoAthlete.id, teamId: demoAthleteTeam.id } },
  update: { status: "APPROVED", reviewerRemarks: "Demo membership approved.", reviewedBy: demoHeadCoach.id, reviewedAt: new Date() },
  create: { athleteAccountId: demoAthlete.id, teamId: demoAthleteTeam.id, status: "APPROVED", message: "Demo athlete team request", reviewedBy: demoHeadCoach.id, reviewedAt: new Date() },
})
await prisma.athleteTeamMembership.upsert({
  where: { athleteAccountId_teamId: { athleteAccountId: demoAthlete.id, teamId: demoAthleteTeam.id } },
  update: { status: "ACTIVE" },
  create: { athleteAccountId: demoAthlete.id, teamId: demoAthleteTeam.id, status: "ACTIVE" },
})

for (const application of demoApplications) {
  const account = await prisma.userAccount.findUnique({ where: { email: application.email } })
  const team = application.teamType === "EXISTING"
    ? await prisma.team.findUnique({ where: { normalizedName: application.teamName.toLowerCase() } })
    : null
  await prisma.coachApplication.upsert({
    where: { reference: application.reference },
    update: { ...application, accountId: account?.id, teamId: team?.id },
    create: {
      ...application,
      passwordHash: passwordHash,
      accountId: account?.id,
      teamId: team?.id,
      history: { create: [
        { status: "PENDING_VERIFICATION", actor: "Applicant" },
        { status: application.status, actor: "Elena Navarro", remarks: application.administratorRemarks || undefined },
      ] },
    },
  })
}

await prisma.$disconnect()
console.log(`Seeded ${demoAccounts.length} TaekFlow demo accounts.`)
