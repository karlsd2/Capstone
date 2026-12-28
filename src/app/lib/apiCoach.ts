import { apiRequest } from "./apiAuth"
import type { CoachApplication, CoachApplicationStatus, UploadedDocument } from "./coachApplications"
import type { Team, Designation } from "./teams"

type ApiApplication = CoachApplication & { accountId?: string | null; teamId?: number | null }

export type CoachApplicationPayload = {
  fullName: string
  email: string
  contact: string
  address: string
  licenseNumber: string
  issuingOrganization: string
  expirationDate?: string
  experience: string
  certificate: UploadedDocument
  designation: Designation
  teamType: "existing" | "new"
  teamName: string
  teamLocation: string
  affiliationDocument: UploadedDocument
  password: string
}

const decisionStatuses = ["Under Review", "Requires Correction", "Approved", "Rejected"] as const
export type CoachDecisionStatus = typeof decisionStatuses[number]

export function isCoachDecisionStatus(value: CoachApplicationStatus): value is CoachDecisionStatus {
  return (decisionStatuses as readonly string[]).includes(value)
}

export async function listTeamsApi() {
  const result = await apiRequest<{ teams: Team[] }>("/api/teams")
  return result.teams
}

export async function createTeamApi(input: { name: string; location: string; description?: string; contactEmail?: string; phone?: string }) {
  const result = await apiRequest<{ team: Team }>("/api/teams", { method: "POST", body: JSON.stringify(input) })
  return result.team
}

export async function updateTeamApi(id: number, input: { name: string; location: string; description?: string; contactEmail?: string; phone?: string }) {
  const result = await apiRequest<{ team: Team }>(`/api/teams/${id}`, { method: "PATCH", body: JSON.stringify(input) })
  return result.team
}

export async function createCoachApplicationApi(input: CoachApplicationPayload) {
  const result = await apiRequest<{ application: ApiApplication }>("/api/coach-applications", { method: "POST", body: JSON.stringify(input) })
  return result.application
}

export async function getCoachApplicationStatusApi(input: { reference: string; email: string; password: string }) {
  const result = await apiRequest<{ application: ApiApplication }>("/api/coach-applications/status", { method: "POST", body: JSON.stringify(input) })
  return result.application
}

export async function resubmitCoachApplicationApi(id: string, input: CoachApplicationPayload) {
  const result = await apiRequest<{ application: ApiApplication }>(`/api/coach-applications/${encodeURIComponent(id)}/resubmit`, {
    method: "PATCH",
    body: JSON.stringify(input),
  })
  return result.application
}

export async function listCoachApplicationsApi() {
  const result = await apiRequest<{ applications: ApiApplication[] }>("/api/coach-applications")
  return result.applications
}

export async function decideCoachApplicationApi(id: string, status: CoachDecisionStatus, remarks?: string) {
  const result = await apiRequest<{ application: ApiApplication; team?: Team; teamId?: number; teamAction?: string }>(`/api/coach-applications/${encodeURIComponent(id)}/decision`, {
    method: "PATCH",
    body: JSON.stringify({ status, remarks }),
  })
  return result
}
