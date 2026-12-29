import { beltRecordKey, readBeltRecords } from "./beltPromotions"
import { athleteDemoAccount, seasonRoster } from "./sampleSeason"
import { resultsKey, summarizeResults, type ResultBook } from "./competitionResults"
import { readScheduleData } from "./matchSchedule"
import { readPublishedResults, type PublishedResults } from "./publishedResults"
import { readAthleteProfile } from "./athleteProfiles"
import type { Team } from "./teams"

type AthleteStatus = "Active" | "Inactive" | "Suspended";

export interface Athlete {
  id: number; name: string; athleteId: string; gender: string;
  ageCategory: string; division: string; weight: string;
  status: AthleteStatus; tournaments: number; belt: string;
  email?: string;
  birthdate?: string; weightKg?: string;
}

export interface RosterJoinRequest {
  id: number; name: string; gender: string; age: number | null;
  category: string; athleteId: string; requestDate: string;
  status: "Pending" | "Accepted" | "Rejected" | "Withdrawn";
  athleteEmail?: string;
  /** Persistent API request id. Browser-preview requests leave this unset. */
  apiId?: string;
}

export { athleteDemoAccount }

export const sampleRosterRequests: RosterJoinRequest[] = [
  { id: 1, name: "Nico Arellano", gender: "Male", age: 17, category: "Junior – Kyorugi", athleteId: "ATH-009", requestDate: "December 18, 2026", status: "Pending" },
  { id: 2, name: "Janelle Soriano", gender: "Female", age: 14, category: "Cadet – Poomsae", athleteId: "ATH-010", requestDate: "December 17, 2026", status: "Pending" },
  { id: 3, name: athleteDemoAccount.name, athleteEmail: athleteDemoAccount.email, gender: "Male", age: 22, category: "Senior – Kyorugi", athleteId: "ATH-011", requestDate: "September 30, 2026", status: "Accepted" },
  { id: 4, name: "Angelica Ramos", gender: "Female", age: 19, category: "Senior – Poomsae", athleteId: "ATH-012", requestDate: "September 28, 2026", status: "Rejected" },
];

export const requestKey = (teamId: number) => `tkd-coach-join-requests:${teamId}`

export function readRosterRequests(teamId: number): RosterJoinRequest[] | null {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(requestKey(teamId)) ?? "null")
    return Array.isArray(data) ? data : null
  } catch {
    return null
  }
}

export function saveRosterRequests(teamId: number, requests: RosterJoinRequest[]) {
  localStorage.setItem(requestKey(teamId), JSON.stringify(requests))
}

export function requestsForTeam(teamId: number) {
  const stored = readRosterRequests(teamId);
  if (teamId !== 1) return stored ?? [];
  return stored?.map(request => request.id === 3 && request.athleteId === "ATH-011" &&
    request.name === athleteDemoAccount.name && !request.athleteEmail
    ? { ...request, athleteEmail: athleteDemoAccount.email }
    : request) ?? sampleRosterRequests;
}

export function withdrawRosterRequest(teamId: number, requestId: number, email: string) {
  const requests = requestsForTeam(teamId);
  const pending = requests.find(request => request.id === requestId && request.status === "Pending" &&
    request.athleteEmail?.trim().toLowerCase() === email.trim().toLowerCase());
  if (!pending) return false;
  saveRosterRequests(teamId, requests.map(request => request === pending ? { ...request, status: "Withdrawn" } : request));
  return true;
}

export function publishedTeamStats(team: Team, events: PublishedResults[]) {
  const placements = events.flatMap(event => event.placements.filter(row => row.team === team.name))
  const bouts = events.flatMap(event => event.outcomes.filter(row => row.team === team.name && row.event === "Kyorugi"))
  const wins = bouts.filter(row => row.event === "Kyorugi" && row.won).length
  const medals = (place: number) => placements.filter(row => row.place === place).length
  return {
    tournaments: events.filter(event => event.outcomes.some(row => row.team === team.name)).length,
    wins, losses: bouts.length - wins, gold: medals(1), silver: medals(2), bronze: medals(3),
  }
}

export function publishedTeamRecords(teams: Team[]) {
  const events = Object.values(readPublishedResults())
  return teams.map(team => ({ ...team, athletes: team.apiBacked ? team.athletes : rosterForTeam(team, []).length, ...publishedTeamStats(team, events) }))
}

export function teamRecords(teams: Team[], books = Object.values(readScheduleData<ResultBook>(resultsKey))) {
  const stats = summarizeResults(books).teams
  return teams.map(team => {
    const summary = stats.find(row => row.team === team.name)
    return {
      ...team, athletes: rosterForTeam(team, books).length,
      tournaments: books.filter(book => book.athletes.some(entry => entry.team === team.name)).length,
      wins: summary?.wins ?? 0, losses: summary?.losses ?? 0,
      gold: summary?.gold ?? 0, silver: summary?.silver ?? 0, bronze: summary?.bronze ?? 0,
    }
  })
}

export function rosterForTeam(team: Team, books: ResultBook[] = Object.values(readScheduleData<ResultBook>(resultsKey))): Athlete[] {
  const belts = readBeltRecords()
  const roster = seasonRoster(team.id).map(athlete => ({
    ...athlete, belt: belts[beltRecordKey(team.id, athlete.athleteId)]?.belt ?? athlete.belt,
  }))
  for (const request of requestsForTeam(team.id)) {
    if (request.status !== "Accepted") continue
    const profile = request.athleteEmail ? readAthleteProfile(request.athleteEmail) : undefined
    const competitor = profile ? {
      name: profile.name || request.name, gender: profile.gender || request.gender,
      birthdate: profile.birthdate, weightKg: profile.weightKg,
    } : { name: request.name, gender: request.gender }
    const existing = roster.findIndex(athlete => athlete.athleteId === request.athleteId ||
      (!request.athleteEmail && athlete.name === request.name))
    if (existing >= 0) {
      roster[existing] = { ...roster[existing], ...(profile ? competitor : {}),
        ...(profile?.beltClaim && !belts[beltRecordKey(team.id, request.athleteId)] ? { belt: profile.beltClaim.status === "Verified" ? profile.beltClaim.rank : "Pending coach verification" } : {}),
        ...(request.athleteEmail ? { email: request.athleteEmail } : {}), status: "Active" }
      continue
    }
    const [ageCategory, division] = request.category.split(/\s+[–—-]\s+/)
    roster.push({
      id: -(team.id * 10000 + request.id), athleteId: request.athleteId, ...competitor,
      ageCategory, division: profile?.division || division || "—", status: "Active",
      weight: "—", email: request.athleteEmail,
      belt: belts[beltRecordKey(team.id, request.athleteId)]?.belt ??
        (profile?.beltClaim ? profile.beltClaim.status === "Verified" ? profile.beltClaim.rank : "Pending coach verification" : "—"), tournaments: 0,
    })
  }
  return roster.map(athlete => ({
    ...athlete, tournaments: books.filter(book => book.athletes.some(entry =>
      entry.team === team.name && (entry.athleteId ? entry.athleteId === athlete.athleteId : entry.athleteName === athlete.name))).length,
  }))
}
