import type { Tournament } from "../components/TournamentDialog";

export type CalendarStatus = Tournament["status"] | "Scheduling conflict";

export const calendarStatuses: CalendarStatus[] = [
  "Upcoming", "Registration Open", "Registration Closed", "Ongoing", "Completed", "Cancelled", "Scheduling conflict",
];

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00`);
}

export function occursOn(event: Tournament, date: string) {
  return event.date <= date && (event.endDate || event.date) >= date;
}

export function upcomingTournaments(events: Tournament[], today: string) {
  return events.filter((event) => event.status !== "Completed" && event.status !== "Cancelled" &&
    (event.endDate || event.date) >= today).sort((a, b) => a.date.localeCompare(b.date));
}

export function calendarStart(events: Tournament[], initialId?: string, today = new Date()) {
  const selected = events.find((event) => event.id === initialId);
  if (selected) return dateFromKey(selected.date);
  const key = dateKey(today);
  if (events.some((event) => occursOn(event, key))) return today;
  const next = upcomingTournaments(events, key)[0];
  if (next) return dateFromKey(next.date);
  return today;
}

export function assignmentNames(value?: string) {
  return (value ?? "").split(",").map((name) => name.trim()).filter(Boolean);
}

export function calendarConflicts(event: Tournament, events: Tournament[]) {
  if (event.status === "Cancelled") return [];
  const normalize = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
  const reasons = new Set<string>();
  for (const other of events) {
    if (event.id === other.id || other.status === "Cancelled" ||
      event.date > (other.endDate || other.date) || other.date > (event.endDate || event.date)) continue;
    const knownHours = event.startsAt && event.endsAt && other.startsAt && other.endsAt;
    if (knownHours && (event.startsAt! >= other.endsAt! || other.startsAt! >= event.endsAt!)) continue;
    const scope = knownHours ? "Overlapping hours" : "Overlapping dates";
    if (event.venue.trim() && normalize(event.venue) === normalize(other.venue)) {
      reasons.add(`${scope} with ${other.name} at the same venue.`);
    }
    for (const [label, names, otherNames] of [
      ["official", event.assignedOfficials, other.assignedOfficials],
      ["resource", event.assignedResources, other.assignedResources],
    ]) {
      const assigned = new Set(assignmentNames(otherNames).map(normalize));
      for (const name of assignmentNames(names)) {
        if (assigned.has(normalize(name))) reasons.add(`${scope} with ${other.name} for ${label} ${name}.`);
      }
    }
  }
  return [...reasons];
}
