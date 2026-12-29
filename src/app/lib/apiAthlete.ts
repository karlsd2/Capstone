import { apiRequest } from "./apiAuth"
import { athleteAge } from "./athleteProfiles"
import type { RosterJoinRequest } from "./rosters"

export type ApiAthleteProfile = {
  id: string
  accountId: string
  birthdate: string
  gender: string
  phone: string
  address: string
  emergencyContact: string
  weightKg: string
  division: string
}

export type ApiAthleteJoinRequest = {
  id: string
  teamId: number
  status: "Pending" | "Approved" | "Rejected" | "Withdrawn"
  message: string
  reviewerRemarks: string
  requestDate: string
  reviewedAt?: string
  team: { id: number; name: string; location: string; headCoach: { name: string; email: string } }
  athlete: { id: string; fullName: string; email: string; profile?: ApiAthleteProfile }
}

export type ApiAthleteMembership = {
  id: string
  teamId: number
  status: "ACTIVE" | "REMOVED"
  joinedAt: string
  team: { id: number; name: string; location: string }
  athlete: { id: string; fullName: string; email: string; profile?: ApiAthleteProfile }
}

export type ApiAthleteWorkspace = {
  account: { id: string; email: string; fullName: string }
  profile?: ApiAthleteProfile
  requests: ApiAthleteJoinRequest[]
  memberships: ApiAthleteMembership[]
}

export async function getAthleteWorkspaceApi() {
  return apiRequest<ApiAthleteWorkspace>("/api/athletes/me")
}

export async function updateAthleteProfileApi(input: Partial<Omit<ApiAthleteProfile, "id" | "accountId">> & { fullName?: string }) {
  const result = await apiRequest<{ profile: ApiAthleteProfile }>("/api/athletes/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  })
  return result.profile
}

export async function createAthleteJoinRequestApi(teamId: number, message?: string) {
  const result = await apiRequest<{ request: ApiAthleteJoinRequest }>(`/api/teams/${teamId}/join-requests`, {
    method: "POST",
    body: JSON.stringify({ message }),
  })
  return result.request
}

export async function listTeamJoinRequestsApi(teamId: number) {
  const result = await apiRequest<{ requests: ApiAthleteJoinRequest[] }>(`/api/teams/${teamId}/join-requests`)
  return result.requests
}

export async function decideAthleteJoinRequestApi(id: string, decision: "APPROVED" | "REJECTED", remarks?: string) {
  const result = await apiRequest<{ request: ApiAthleteJoinRequest }>(`/api/athlete-team-requests/${encodeURIComponent(id)}/decision`, {
    method: "PATCH",
    body: JSON.stringify({ decision, remarks }),
  })
  return result.request
}

export async function withdrawAthleteJoinRequestApi(id: string) {
  const result = await apiRequest<{ request: ApiAthleteJoinRequest }>(`/api/athlete-team-requests/${encodeURIComponent(id)}/withdraw`, {
    method: "PATCH",
  })
  return result.request
}

export async function getTeamRosterApi(teamId: number) {
  const result = await apiRequest<{ roster: ApiAthleteMembership[] }>(`/api/teams/${teamId}/roster`)
  return result.roster
}

/** Convert the API request to the existing roster UI model while preserving its server id. */
export function toRosterJoinRequest(request: ApiAthleteJoinRequest, index = 0): RosterJoinRequest {
  const profile = request.athlete.profile
  // Keep the existing numeric UI model while making server-backed ids stable
  // across refreshes. The fallback index only applies to an empty id.
  const numericId = request.id
    ? Math.max(1, Array.from(request.id).reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) % 900_000, 7))
    : Math.max(1, index + 1)
  return {
    id: numericId,
    apiId: request.id,
    name: request.athlete.fullName,
    athleteEmail: request.athlete.email,
    gender: profile?.gender || "Not provided",
    age: athleteAge(profile?.birthdate || "") ?? null,
    category: profile?.division ? `Not provided – ${profile.division}` : "Not provided",
    athleteId: profile?.id || request.athlete.id,
    requestDate: new Date(request.requestDate).toLocaleDateString("en-PH", { dateStyle: "medium" }),
    status: request.status === "Approved" ? "Accepted" : request.status,
  }
}
