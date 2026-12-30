import { drawSettingsKey } from "./competitionDraw"
import { draftScheduleKey, publishedScheduleKey, resultsKey } from "./competitionStorage"
import type { Tournament } from "../components/TournamentDialog"

import { registrationIsOpen, tournamentsStorageKey } from "./tournamentTiming"

export interface Registration {
  id: number
  apiId?: string
  tournamentId?: string
  athleteAccountId?: string
  teamId?: number
  athleteName: string
  athleteId?: string
  coach: string
  team: string
  division: string
  belt: string
  weight: string
  age: number
  tournament: string
  status: "removed" | "approved" | "rejected" | "correction_needed"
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
    return Array.isArray(stored) ? stored.map(row => row.status === "pending" ? { ...row, status: "approved" } : row) : [];
  } catch {
    return [];
  }
}

export function submitTournamentRegistration(tournamentId: string, entry: Omit<Registration, "id" | "status" | "submittedAt">) {
  if (!registrationIsOpen(tournamentId, entry.tournament))
    throw new Error("Registration is closed for this tournament. Choose another open tournament.");
  const current = readTournamentRegistrations();
  if (current.some((row) => row.status === "approved" &&
      (row.athleteId && entry.athleteId ? row.athleteId === entry.athleteId :
        row.athleteName.trim().toLowerCase() === entry.athleteName.trim().toLowerCase()) &&
      row.team === entry.team && row.tournament === entry.tournament && divisionLabel(row) === divisionLabel(entry))) {
    throw new Error("This athlete already has a registration for the selected division.");
  }
  const id = Math.max(0, ...current.map((row) => row.id)) + 1;
  const updated: Registration[] = [...current, { ...entry, id, status: "approved", submittedAt: new Date().toISOString() }];
  localStorage.setItem(registrationStorageKey, JSON.stringify(updated));
  return updated;
}

export function removeTournamentRegistration(tournamentId: string, entry: Registration, official: string,
  reason: string, ownTeams: ReadonlySet<string>) {
  const current = readTournamentRegistrations()
  const target = current.find(row => row.id === entry.id && row.tournament === entry.tournament)
  if (!target || target.status !== "approved" || target.submittedAt !== entry.submittedAt)
    throw new Error("This registration has changed. Reopen Athlete Registrations.")
  if (ownTeams.has(target.team.trim().toLowerCase()))
    throw new Error("Another official must remove entries from your team.")
  if (!reason.trim()) throw new Error("Enter a reason so the coach can correct the entry.")
  const read = (key: string) => JSON.parse(localStorage.getItem(key) ?? "{}")
  const catalog: Tournament[] = JSON.parse(localStorage.getItem(tournamentsStorageKey) ?? "[]")
  if (!catalog.some(item => item.id === tournamentId && (item.registrationName ?? item.name) === target.tournament))
    throw new Error("Tournament changed. Reopen Athlete Registrations.")
  if (read(resultsKey)[tournamentId])
    throw new Error("This tournament is unavailable or has recorded results. Registration changes are locked.")
  const updated: Registration[] = current.map(row => row === target
    ? { ...row, status: "removed", reviewedBy: official, reviewedAt: new Date().toISOString(), remarks: reason.trim() } : row)

  // Withdraw obsolete pairings and dependent matches until the schedule is rebuilt.
  const changes = new Map<string, unknown>()
  const draws = read(drawSettingsKey)
  if (draws[tournamentId]?.[divisionLabel(target)]) {
    delete draws[tournamentId][divisionLabel(target)]
    changes.set(drawSettingsKey, draws)
  }
  for (const key of [draftScheduleKey, publishedScheduleKey]) {
    const schedules = read(key)
    if (!schedules[tournamentId]) continue
    delete schedules[tournamentId]
    changes.set(key, schedules)
  }
  changes.set(registrationStorageKey, updated)
  const previous = new Map<string, string>()
  try {
    for (const [key, value] of changes) {
      const original = localStorage.getItem(key)!
      localStorage.setItem(key, JSON.stringify(value))
      previous.set(key, original)
    }
  } catch {
    for (const [key, value] of previous) localStorage.setItem(key, value)
    throw new Error("Could not save the removal. Check browser storage and try again.")
  }
  return updated
}
