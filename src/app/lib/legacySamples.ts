import type { Tournament } from "../components/TournamentDialog"
import type { Registration } from "./registrations"
import { seedApplications, type CoachApplication } from "./coachApplications"
import { sampleRosterRequests, type RosterJoinRequest } from "./rosters"
import { mockTeams, type Team } from "./teams"

// Recognition only. These records are never used as application defaults.
type Division = Tournament["divisions"][number]
const senior: Division = {
  id: "senior", event: "Kyorugi", age: "Senior (18–30)",
  gender: "Male", weight: "Above 63 kg to 68 kg", belt: "Red–Black Belt",
}
const junior: Division = {
  id: "junior", event: "Kyorugi", age: "Junior (15–17)",
  gender: "Female", weight: "Above 42 kg to 44 kg", belt: "Red–Black Belt",
}
const forms: Division = {
  id: "forms", event: "Poomsae", age: "Senior (18–30)",
  gender: "Female", weight: "", belt: "Black Belt",
}

export const legacyTournaments: Tournament[] = [
  {
    id: "camsur",
    endDate: "2026-07-16",
    organizer: "Regional tournament office",
    name: "CamSur Regional Cup 2026",
    date: "2026-07-15",
    venue: "CamSur Sports Complex, Pili",
    status: "Registration Open",
    teams: 6,
    athletes: 48,
    divisions: [senior, junior, forms],
  },
  {
    id: "bicol",
    endDate: "2026-08-21",
    organizer: "Regional tournament office",
    name: "Bicol Open Championship 2026",
    date: "2026-08-20",
    venue: "Naga City Sports Center",
    status: "Upcoming",
    teams: 4,
    athletes: 32,
    divisions: [{ ...senior, id: "bicol-senior" }],
  },
  {
    id: "youth",
    endDate: "2026-06-11",
    organizer: "Regional tournament office",
    name: "Region V Youth Invitational 2026",
    date: "2026-06-10",
    venue: "Legazpi City Gymnasium",
    status: "Completed",
    teams: 8,
    athletes: 64,
    divisions: [{ ...junior, id: "youth-junior" }, { ...forms, id: "youth-forms", age: junior.age }],
  },
  {
    id: "spring",
    endDate: "2026-09-30",
    organizer: "Regional tournament office",
    name: "Spring Belt Promotion Tournament",
    date: "2026-09-30",
    venue: "CamSur Sports Complex, Pili",
    status: "Registration Closed",
    teams: 5,
    athletes: 40,
    divisions: [{ ...forms, id: "spring-forms" }],
  },
]


export function sameRecord(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false
  return Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, value]) =>
    Object.prototype.hasOwnProperty.call(b, key) && sameRecord(value, (b as Record<string, unknown>)[key]))
}

// The original imports lacked roster IDs and used date-only submission dates.
// Coach-created entries use ISO timestamps and subsequent reviews are user work.
const originalNames = new Set([
  "Ramon Torres", "Miguel Ramos", "Paolo Garcia", "Enzo Villanueva", "Noel Castillo",
  "Andre Flores", "Luis Navarro", "Gabriel Tan", "Jose Mendoza", "Carlo Reyes",
  "Ana Cruz", "Natalia Flores", "Sofia Mendoza", "Lea Ramos", "Mika Santos",
  "Sheila Reyes", "Camille Tan", "Angela Flores", "Marco Ibarra", "Carlos Bautista",
  "Liza Mendoza", "Juan Carlos Reyes", "Maria Santos", "Carlo Bautista", "Grace Aquino", "David Lim",
])

export function oldRegistration(entry: Registration) {
  return legacyTournaments.some(event => event.name === entry.tournament) &&
    !entry.athleteId && !entry.reviewedAt && !entry.reviewedBy && !entry.remarks &&
    Number.isInteger(entry.id) && entry.id > 0 &&
    originalNames.has(entry.athleteName) && /^2026-0[4567]-\d\d$/.test(entry.submittedAt) &&
    /^(Kyorugi|Poomsae) – (Senior|Junior|Cadet) (Male|Female)$/.test(entry.division)
}

export function updateRequest(request: RosterJoinRequest) {
  const [first, second, member] = sampleRosterRequests
  if (sameRecord(request, { ...first, name: "Juan Dela Cruz", requestDate: "October 5, 2026" })) return first
  if (sameRecord(request, { ...second, name: "Maria Garcia", age: 15, requestDate: "October 3, 2026" })) return second
  if (!request.athleteEmail && sameRecord({ ...request, athleteEmail: member.athleteEmail }, member)) return member
  return request
}

export function updateApplication(application: CoachApplication) {
  const [head, pending] = seedApplications
  if (application.id === head.id) {
    const previous = { ...head, contact: "+63 917 987 6543",
      history: [head.history[0], { ...head.history[1], actor: "Tournament Official" }] }
    if (sameRecord(application, previous)) return head
  }
  if (application.id === pending.id) {
    const submittedAt = "May 21, 2026 · 2:35 PM"
    const updatedAt = "May 23, 2026 · 9:10 AM"
    const previous = { ...pending, submittedAt, updatedAt,
      history: [{ ...pending.history[0], date: submittedAt }, { ...pending.history[1], date: updatedAt }] }
    if (sameRecord(application, previous)) return pending
  }
  return application
}

const oldStats = [
  [12, 4, 32, 11, 8, 4, 3], [8, 4, 26, 12, 6, 5, 4], [14, 4, 22, 15, 4, 6, 5],
  [9, 3, 18, 15, 3, 3, 6], [7, 3, 12, 15, 2, 4, 3], [6, 2, 8, 13, 1, 2, 4],
]

export function hasOldStats(team: Team) {
  return sameRecord(oldStats[team.id - 1], [team.athletes, team.tournaments, team.wins, team.losses, team.gold, team.silver, team.bronze])
}

export function updateTeam(team: Team) {
  const club = mockTeams.find(item => item.id === team.id && item.name === team.name &&
    item.headCoach.email === team.headCoach.email)
  if (!club) return team
  const next = { ...club, ...team }
  if (team.id === 5 && team.location === "Camarines Norte") next.location = club.location
  if (team.id === 1) {
    if (team.phone === "+63 917 123 4567") next.phone = club.phone
    if (team.contactEmail === "naga.tkd@email.com") next.contactEmail = club.headCoach.email
    if (team.description === "A premier Taekwondo club in the Bicol Region, producing competitive athletes across all age groups.")
      next.description = club.description
  }
  return next
}
