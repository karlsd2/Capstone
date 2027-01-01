import { apiRequest } from "./apiAuth"

export type CompetitionArtifactKind =
  | "DRAW"
  | "SCHEDULE_DRAFT"
  | "SCHEDULE_PUBLICATION"
  | "RESULT_BOOK"
  | "RESULT_PUBLICATION"
  | "RANKING_PUBLICATION"
  | "MEDAL_PUBLICATION"
  | "REPORT_PUBLICATION"

export interface CompetitionArtifact<T = Record<string, unknown>> {
  tournamentId: string | null
  scopeKey: string
  kind: CompetitionArtifactKind
  payload: T
  publishedAt: string | null
  updatedAt: string
}

type ArtifactResponse = { artifacts: CompetitionArtifact[] }

function mapArtifact<T>(artifact: CompetitionArtifact): CompetitionArtifact<T> {
  return artifact as CompetitionArtifact<T>
}

export async function listCompetitionArtifactsApi() {
  const result = await apiRequest<ArtifactResponse>("/api/competition-artifacts")
  return result.artifacts
}

export async function listPublishedCompetitionArtifactsApi() {
  const result = await apiRequest<ArtifactResponse>("/api/public/competition-artifacts")
  return result.artifacts
}

export async function getPublishedCompetitionArtifactsApi(tournamentId: string) {
  const result = await apiRequest<ArtifactResponse>(`/api/competition-artifacts/${encodeURIComponent(tournamentId)}`)
  return result.artifacts
}

export async function saveCompetitionArtifactApi<T extends Record<string, unknown>>(
  tournamentId: string,
  kind: CompetitionArtifactKind,
  payload: T,
) {
  const result = await apiRequest<{ artifact: CompetitionArtifact<T> }>(
    `/api/competition-artifacts/${encodeURIComponent(tournamentId)}/${kind}`,
    { method: "PUT", body: JSON.stringify({ payload }) },
  )
  return mapArtifact<T>(result.artifact)
}

export async function saveScopedCompetitionArtifactApi<T extends Record<string, unknown>>(
  scopeKey: string,
  kind: CompetitionArtifactKind,
  payload: T,
) {
  const result = await apiRequest<{ artifact: CompetitionArtifact<T> }>(
    `/api/competition-artifacts/scope/${encodeURIComponent(scopeKey)}/${kind}`,
    { method: "PUT", body: JSON.stringify({ payload }) },
  )
  return mapArtifact<T>(result.artifact)
}

export async function deleteCompetitionArtifactApi(tournamentId: string, kind: CompetitionArtifactKind) {
  return apiRequest<{ deleted: boolean }>(
    `/api/competition-artifacts/${encodeURIComponent(tournamentId)}/${kind}`,
    { method: "DELETE" },
  )
}
