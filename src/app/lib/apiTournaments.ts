import { apiRequest } from "./apiAuth"
import type { Division, Tournament } from "../components/TournamentDialog"

type ApiTournament = Omit<Tournament, "divisions"> & { divisions: Division[] }

export type TournamentPayload = {
  id?: string
  name: string
  date: string
  endDate: string
  venue: string
  organizer?: string
  registrationName?: string
  registrationOpens?: string
  registrationDeadline?: string
  registrationClosedEarly?: boolean
  startsAt?: string
  endsAt?: string
  assignedOfficials?: string
  assignedResources?: string
  status: Tournament["status"]
  divisions: Division[]
}

function mapTournament(item: ApiTournament): Tournament {
  return {
    ...item,
    divisions: item.divisions.map(division => ({ ...division, event: division.event === "Poomsae" ? "Poomsae" : "Kyorugi" })),
  }
}

export async function listTournamentsApi() {
  const result = await apiRequest<{ tournaments: ApiTournament[] }>("/api/tournaments")
  return result.tournaments.map(mapTournament)
}

export async function getTournamentApi(id: string) {
  const result = await apiRequest<{ tournament: ApiTournament }>(`/api/tournaments/${encodeURIComponent(id)}`)
  return mapTournament(result.tournament)
}

export async function createTournamentApi(input: TournamentPayload) {
  const result = await apiRequest<{ tournament: ApiTournament }>("/api/tournaments", {
    method: "POST",
    body: JSON.stringify(input),
  })
  return mapTournament(result.tournament)
}

export async function updateTournamentApi(id: string, input: TournamentPayload) {
  const result = await apiRequest<{ tournament: ApiTournament }>(`/api/tournaments/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ ...input, id }),
  })
  return mapTournament(result.tournament)
}
