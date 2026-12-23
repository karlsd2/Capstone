import type { Tournament } from "../components/TournamentDialog"

import { registrationIsOpen } from "./tournamentTiming"

export interface Registration {
  id: number
  athleteName: string
  athleteId?: string
  coach: string
  team: string
  division: string
  belt: string
  weight: string
  age: number
  tournament: string
  status: "pending" | "approved" | "rejected" | "correction_needed"
  submittedAt: string
  reviewedBy?: string
  reviewedAt?: string
  remarks?: string
}

export function competitorKey(entry: Pick<Registration, "athleteId" | "athleteName" | "team">) {
  return JSON.stringify([entry.team.trim().toLowerCase(), entry.athleteId
    ? ["id", entry.athleteId] : ["name", entry.athleteName.trim().toLowerCase()]])
}

export function divisionLabel(entry: Pick<Registration, "division" | "weight">) {
  return entry.division.startsWith("Kyorugi")
    ? `${entry.division} · ${entry.weight}`
    : entry.division
}

export function registrationDivision(item: { event: string; age: string; gender: string; belt: string }) {
  return [item.event, item.age, item.gender, item.belt].join(" / ")
}

export function participation(event: Tournament, registrations: Registration[]) {
  const entries = registrations.filter(entry => entry.tournament === (event.registrationName ?? event.name))
  if (!entries.length) return event
  const approved = entries.filter(entry => entry.status === "approved")
  return {
    ...event, teams: new Set(approved.map(entry => entry.team)).size,
    athletes: new Set(approved.map(competitorKey)).size,
  }
}

export const registrationStorageKey = "tkd-tournament-registrations";

export function readTournamentRegistrations(): Registration[] {
  try {
    const stored = JSON.parse(localStorage.getItem(registrationStorageKey) ?? "null");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export function submitTournamentRegistration(tournamentId: string, entry: Omit<Registration, "id" | "status" | "submittedAt">) {
  if (!registrationIsOpen(tournamentId, entry.tournament))
    throw new Error("Registration is closed for this tournament. Choose another open tournament.");
  const current = readTournamentRegistrations();
  if (current.some((row) => row.status !== "rejected" &&
      (row.athleteId && entry.athleteId ? row.athleteId === entry.athleteId :
        row.athleteName.trim().toLowerCase() === entry.athleteName.trim().toLowerCase()) &&
      row.team === entry.team && row.tournament === entry.tournament && divisionLabel(row) === divisionLabel(entry))) {
    throw new Error("This athlete already has a registration for the selected division.");
  }
  const id = Math.max(0, ...current.map((row) => row.id)) + 1;
  const updated: Registration[] = [...current, { ...entry, id, status: "pending", submittedAt: new Date().toISOString() }];
  localStorage.setItem(registrationStorageKey, JSON.stringify(updated));
  return updated;
}

export function reviewTournamentRegistration(entry: Registration, ownTeams: ReadonlySet<string>) {
  const current = readTournamentRegistrations();
  const target = current.find((row) => row.id === entry.id);
  if (!target || target.status !== "pending" || target.submittedAt !== entry.submittedAt)
    throw new Error("This entry is no longer pending. Reopen Athlete Registrations to refresh the list.");
  if (ownTeams.has(target.team.trim().toLowerCase()))
    throw new Error("Another Official must review registrations from your team.");
  if (entry.status !== "approved" && entry.status !== "rejected")
    throw new Error("Choose approval or rejection.");
  const updated = current.map((row) => row.id === target.id
    ? { ...row, status: entry.status, reviewedBy: entry.reviewedBy, reviewedAt: new Date().toISOString(), remarks: entry.remarks } : row);
  localStorage.setItem(registrationStorageKey, JSON.stringify(updated));
  return updated;
}
