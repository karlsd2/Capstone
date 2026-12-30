import { apiRequest } from "./apiAuth"
import type { Registration } from "./registrations"

type ApiRegistration = {
  id: string
  tournamentId: string
  tournamentName: string
  athleteAccountId: string
  athleteName: string
  athleteId?: string
  coach: string
  coachAccountId?: string
  teamId: number
  team: string
  division: string
  divisionGender?: string
  divisionAge?: string
  belt: string
  weight: string
  age: number
  status: "approved" | "removed"
  submittedAt: string
  reviewedBy?: string
  reviewedAt?: string
  remarks?: string
  removalHistory?: { official: string; reason: string; createdAt: string }[]
}

export type RegistrationPayload = {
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
  registrationOpen: boolean
}

function mapRegistration(item: ApiRegistration): Registration {
  const numericId = Math.max(1, Array.from(item.id).reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) % 900_000, 11))
  return {
    id: numericId,
    apiId: item.id,
    tournamentId: item.tournamentId,
    tournament: item.tournamentName,
    athleteAccountId: item.athleteAccountId,
    athleteName: item.athleteName,
    athleteId: item.athleteId,
    coach: item.coach,
    teamId: item.teamId,
    team: item.team,
    division: item.division,
    belt: item.belt,
    weight: item.weight,
    age: item.age,
    status: item.status,
    submittedAt: item.submittedAt,
    reviewedBy: item.reviewedBy,
    reviewedAt: item.reviewedAt,
    remarks: item.remarks,
  }
}

export async function createTournamentRegistrationApi(input: RegistrationPayload) {
  const result = await apiRequest<{ registration: ApiRegistration }>(`/api/tournaments/${encodeURIComponent(input.tournamentId)}/registrations`, {
    method: "POST",
    body: JSON.stringify(input),
  })
  return mapRegistration(result.registration)
}

export async function listTeamRegistrationsApi(teamId: number) {
  const result = await apiRequest<{ registrations: ApiRegistration[] }>(`/api/teams/${teamId}/registrations`)
  return result.registrations.map(mapRegistration)
}

export async function listOfficialRegistrationsApi(filters: { tournamentId?: string; status?: string; search?: string } = {}) {
  const query = new URLSearchParams()
  if (filters.tournamentId) query.set("tournamentId", filters.tournamentId)
  if (filters.status && filters.status !== "all") query.set("status", filters.status)
  if (filters.search) query.set("search", filters.search)
  const suffix = query.toString() ? `?${query.toString()}` : ""
  const result = await apiRequest<{ registrations: ApiRegistration[] }>(`/api/registrations${suffix}`)
  return result.registrations.map(mapRegistration)
}

export async function removeTournamentRegistrationApi(id: string, reason: string) {
  const result = await apiRequest<{ registration: ApiRegistration }>(`/api/registrations/${encodeURIComponent(id)}/remove`, {
    method: "PATCH",
    body: JSON.stringify({ reason }),
  })
  return mapRegistration(result.registration)
}

export async function listAthleteRegistrationsApi() {
  const result = await apiRequest<{ registrations: ApiRegistration[] }>("/api/athletes/me/registrations")
  return result.registrations.map(mapRegistration)
}
