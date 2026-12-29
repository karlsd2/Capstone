import type { CoachApplication } from "./coachApplications"

export const designations = ["Head Coach", "Assistant Coach"] as const
export type Designation = typeof designations[number]

export interface Coach {
  name: string
  email: string
}

export interface Team {
  id: number
  name: string
  location: string
  description?: string
  contactEmail?: string
  phone?: string
  headCoach: Coach
  assistants: Coach[]
  createdAt?: Date
  athletes: number
  tournaments: number
  wins: number
  losses: number
  gold: number
  silver: number
  bronze: number
  /** Internal marker used to keep server-backed athlete counts authoritative. */
  apiBacked?: boolean
}

const emptyRecord = { athletes: 0, tournaments: 0, wins: 0, losses: 0, gold: 0, silver: 0, bronze: 0 }

export const mockTeams: Team[] = [
  {
    id: 1,
    name: "Naga TKD Academy",
    location: "Naga City, Camarines Sur",
    headCoach: { name: "Marites Gonzales", email: "m.gonzales@tkdv.ph" },
    assistants: [{ name: "Irene Lopez", email: "i.lopez@tkdv.ph" }],
    description: "Kyorugi and recognized Poomsae training for cadet, junior and senior athletes in Naga City.",
    phone: "+63 917 586 4312",
    ...emptyRecord,
  },
  {
    id: 2,
    name: "CamSur TKD Club",
    location: "Pili, Camarines Sur",
    headCoach: { name: "Ricardo Dela Cruz", email: "r.delacruz@tkdv.ph" },
    assistants: [
      { name: "Luis Soriano", email: "l.soriano@tkdv.ph" },
      { name: "Mia Ramos", email: "m.ramos@tkdv.ph" },
    ],
    description: "Pili-based competition squad focused on footwork, sparring and form precision.",
    phone: "+63 928 672 1804",
    ...emptyRecord,
  },
  {
    id: 3,
    name: "Legazpi City TKD",
    location: "Legazpi City, Albay",
    headCoach: { name: "Ana Villanueva", email: "a.villanueva@tkdv.ph" },
    assistants: [],
    description: "Youth development and senior competition training in Legazpi City.",
    phone: "+63 918 753 2419",
    ...emptyRecord,
  },
  {
    id: 4,
    name: "Sorsogon TKD",
    location: "Sorsogon City",
    headCoach: { name: "Roberto Flores", email: "r.flores@tkdv.ph" },
    assistants: [],
    description: "Kyorugi and Poomsae programs for athletes across Sorsogon.",
    phone: "+63 916 384 7251",
    ...emptyRecord,
  },
  {
    id: 5,
    name: "Bicol Warriors TKD",
    location: "Daet, Camarines Norte",
    headCoach: { name: "Eduardo Santos", email: "e.santos@tkdv.ph" },
    assistants: [],
    description: "Daet training club for Camarines Norte athletes competing in regional events.",
    phone: "+63 927 488 2064",
    ...emptyRecord,
  },
  {
    id: 6,
    name: "Albay TKD Academy",
    location: "Legazpi City, Albay",
    headCoach: { name: "Carla Reyes", email: "c.reyes@tkdv.ph" },
    assistants: [],
    description: "Competition training for Albay athletes from cadet through senior level.",
    phone: "+63 915 638 4097",
    ...emptyRecord,
  },
]


export function coachingStaff(team: Team) {
  return [
    { ...team.headCoach, designation: "Head Coach" as const },
    ...team.assistants.map(coach => ({ ...coach, designation: "Assistant Coach" as const })),
  ]
}

export function teamCoach(team: Team, email: string) {
  const account = email.trim().toLowerCase()
  return account ? coachingStaff(team).find(coach => coach.email.trim().toLowerCase() === account) : undefined
}

export function findTeam(teams: Team[], name: string) {
  const key = name.trim().replace(/\s+/g, " ").toLowerCase()
  return teams.find(team => team.name.trim().replace(/\s+/g, " ").toLowerCase() === key)
}

export function assignmentError(team: Team, designation: Designation, email: string) {
  const account = email.trim().toLowerCase()
  if (designation === "Head Coach") {
    // An incumbent may be correcting or verifying their own application.
    if (account && account === team.headCoach.email.trim().toLowerCase()) return ""
    return `${team.name} already has a Head Coach (${team.headCoach.name}). Only one Head Coach is allowed per team.`
  }
  if (teamCoach(team, account)) {
    return "This coach is already on the team."
  }
  return ""
}

export function newTeam(teams: Team[], name: string, headCoach: Coach, location = ""): Team {
  return {
    id: Math.max(0, ...teams.map(team => team.id)) + 1,
    name, location, headCoach, assistants: [],
    athletes: 0, tournaments: 0, wins: 0, losses: 0, gold: 0, silver: 0, bronze: 0,
  }
}

// Rebuild approved affiliations after reload, without replacing an existing head.
export function withApprovedStaff(teams: Team[], applications: CoachApplication[]) {
  const result = [...teams]
  const approved = applications.filter(app => app.status === "Approved").reverse()
  for (const app of approved) {
    if (app.teamType === "new" && app.designation === "Head Coach" && !findTeam(result, app.teamName)) {
      result.unshift(newTeam(result, app.teamName, { name: app.fullName, email: app.email.trim().toLowerCase() }, app.teamLocation))
    }
  }
  for (const app of approved) {
    if (app.designation !== "Assistant Coach") continue
    const team = findTeam(result, app.teamName)
    if (!team || assignmentError(team, app.designation, app.email)) continue
    const coach = { name: app.fullName, email: app.email.trim().toLowerCase() }
    result[result.indexOf(team)] = { ...team, assistants: [...team.assistants, coach] }
  }
  return result
}
