import type { Tournament } from "../components/TournamentDialog"

export const tournamentsStorageKey = "tkd-tournament-catalog"

// Input values are Philippine wall times. Resolve them independently of the device's zone.
const instant = (value: string) => Date.parse(value + "+08:00")
const start = (event: Tournament) => instant(event.date + "T" + (event.startsAt || "00:00"))
const finish = (event: Tournament) => instant((event.endDate || event.date) + "T" +
  (event.endsAt || "23:59:59.999")) + (event.endsAt ? 0 : 1)

export function suggestedWindow(date: string) {
  const day = Date.parse(date + "T00:00:00Z")
  if (!Number.isFinite(day)) return { registrationOpens: "", registrationDeadline: "" }
  const before = (days: number) => new Date(day - days * 86400000).toISOString().slice(0, 10)
  return { registrationOpens: before(45) + "T08:00", registrationDeadline: before(5) + "T23:59" }
}

export function registrationError(event: Tournament) {
  const opens = instant(event.registrationOpens ?? "")
  const closes = instant(event.registrationDeadline ?? "")
  if (![opens, closes, start(event)].every(Number.isFinite)) return "Enter both registration dates and times."
  if (opens >= closes) return "Registration must open before the deadline."
  if (closes >= start(event)) return "The registration deadline must be before the tournament starts."
  return ""
}

export function tournamentStatus(event: Tournament, now = Date.now()): Tournament["status"] {
  if (event.status === "Cancelled") return "Cancelled"
  if (now >= finish(event)) return "Completed"
  if (now >= start(event)) return "Ongoing"
  if (event.registrationClosedEarly) return "Registration Closed"
  // Older events have no window. Respect existing restrictions until the official sets one.
  if (!event.registrationOpens && !event.registrationDeadline) return event.status
  if (registrationError(event)) return "Registration Closed"
  if (now < instant(event.registrationOpens!)) return "Upcoming"
  return now < instant(event.registrationDeadline!) ? "Registration Open" : "Registration Closed"
}

const format = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
})

export function registrationPeriod(event: Tournament) {
  if (registrationError(event)) return ""
  return format.format(instant(event.registrationOpens!)) + " – " +
    format.format(instant(event.registrationDeadline!)) + " PHT"
}

export function registrationIsOpen(id: string, name: string) {
  try {
    const stored: Tournament[] = JSON.parse(localStorage.getItem(tournamentsStorageKey) ?? "[]")
    const event = stored.find(item => item.id === id && (item.registrationName ?? item.name) === name)
    return !!event && tournamentStatus(event) === "Registration Open"
  } catch {
    return false
  }
}
