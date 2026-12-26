import { getActivityEntrants, type ResultBook } from "./competitionResults";
import { dateKey } from "./tournamentCalendar";

export interface PromotionAthlete {
  key: string;
  name: string;
  team: string;
  belt: string;
}

interface Review {
  by: string;
  at: string;
}

export interface PromotionEvent {
  id: string;
  name: string;
  date: string;
  endDate?: string;
  venue: string;
  open: boolean;
  createdBy: string;
}

export const eventsKey = "tkd-belt-promotion-events";

export function readPromotionEvents(): Record<string, PromotionEvent> {
  try {
    const value = JSON.parse(localStorage.getItem(eventsKey) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

export function createPromotionEvent(name: string, date: string, endDate: string, venue: string, official: string, now = new Date()) {
  if (!name.trim() || !venue.trim() || !date || !endDate || date < dateKey(now) || endDate < date)
    throw new Error("Enter a name, venue, and a valid event date range starting today or later.");
  const event: PromotionEvent = {
    id: crypto.randomUUID(), name: name.trim(), date, endDate, venue: venue.trim(), open: true, createdBy: official,
  };
  localStorage.setItem(eventsKey, JSON.stringify({ ...readPromotionEvents(), [event.id]: event }));
  return event;
}

export function acceptsPromotionApplications(event: PromotionEvent | undefined, today: string): event is PromotionEvent {
  return Boolean(event?.open && event.date >= today);
}

export function closePromotionEvent(id: string) {
  const events = readPromotionEvents();
  const event = events[id];
  if (!event) throw new Error("The promotion event could not be found.");
  events[id] = { ...event, open: false };
  localStorage.setItem(eventsKey, JSON.stringify(events));
  return events[id];
}

export interface PromotionApplication {
  target: string;
  event?: Pick<PromotionEvent, "id" | "name" | "date" | "endDate" | "venue">;
  submitted: Review;
  decision?: Review & { approved: boolean; notes: string };
}

export interface BeltRecord {
  athlete: PromotionAthlete;
  belt: string;
  since: string;
  email: string;
  verified?: Review;
  applications: PromotionApplication[];
}

export const beltRecordsKey = "tkd-belt-records";
const normalize = (value: string) => value.trim().toLowerCase();

export function beltRecordKey(teamId: number, athleteId: string) {
  return JSON.stringify([teamId, athleteId]);
}

export function readBeltRecords(): Record<string, BeltRecord> {
  try {
    const stored = JSON.parse(localStorage.getItem(beltRecordsKey) ?? "{}");
    return stored && !Array.isArray(stored) && typeof stored === "object" ? stored : {};
  } catch {
    return {};
  }
}

export function beltRecordForEmail(email: string) {
  return Object.values(readBeltRecords()).find((record) => record.email && record.email === normalize(email));
}

export function saveBeltRecord(athleteKey: string, update: (current?: BeltRecord) => BeltRecord) {
  const records = readBeltRecords();
  const record = update(records[athleteKey]);
  localStorage.setItem(beltRecordsKey, JSON.stringify({ ...records, [athleteKey]: record }));
  return record;
}

export function promotionEligibility(record: BeltRecord, books: ResultBook[], today: string) {
  const black = /\b(?:black|dan|poom)\b/i.test(record.belt);
  const minimumMonths = black ? 12 : 6;
  const minimumCompetitions = black ? 3 : 2;
  const months = Math.max(0, (Number(today.slice(0, 4)) - Number(record.since.slice(0, 4))) * 12 +
    Number(today.slice(5, 7)) - Number(record.since.slice(5, 7)) -
    (today.slice(8) < record.since.slice(8) ? 1 : 0));
  let rosterId: string | undefined;
  try {
    const keyParts: unknown = JSON.parse(record.athlete.key);
    if (Array.isArray(keyParts) && typeof keyParts[1] === "string") rosterId = keyParts[1];
  } catch {
    // Older records may lack an encoded roster ID.
  }
  const competitions = books.filter((book) => book.activities.some((row) =>
    row.date >= record.since && row.date <= today && book.outcomes[row.id] &&
    getActivityEntrants(book, row).some((athlete) => athlete &&
      normalize(athlete.team) === normalize(record.athlete.team) &&
      (rosterId && athlete.athleteId ? athlete.athleteId === rosterId
        : normalize(athlete.athleteName) === normalize(record.athlete.name))))).length;
  return { months, minimumMonths, competitions, minimumCompetitions,
    eligible: months >= minimumMonths && competitions >= minimumCompetitions && Boolean(record.verified) };
}

export function pendingApplication(record?: BeltRecord) {
  return record?.applications.find((item) => !item.decision);
}

export function submitPromotion(record: BeltRecord, books: ResultBook[], target: string, coach: string, event: PromotionEvent | undefined, now = new Date()): BeltRecord {
  if (!acceptsPromotionApplications(event, dateKey(now))) throw new Error("Select a promotion event that is open for applications.");
  if (record.applications.some((item) => item.event?.id === event.id && item.decision?.approved))
    throw new Error("This athlete already received approval for this event.");
  if (pendingApplication(record)) throw new Error("There is already a pending application.");
  if (!promotionEligibility(record, books, dateKey(now)).eligible) throw new Error("This athlete is not eligible for promotion review yet.");
  if (!target.trim() || normalize(target) === normalize(record.belt)) throw new Error("Enter a different target belt.");
  return { ...record, applications: [...record.applications, {
    event: { id: event.id, name: event.name, date: event.date, endDate: event.endDate, venue: event.venue },
    target: target.trim(), submitted: { by: coach, at: now.toISOString() },
  }] };
}

export function decidePromotion(record: BeltRecord, books: ResultBook[], approved: boolean, notes: string, official: string, now = new Date()): BeltRecord {
  const application = pendingApplication(record);
  if (!application) throw new Error("There is no pending application.");
  const today = dateKey(now);
  if (approved && !promotionEligibility(record, books, today).eligible)
    throw new Error("Eligibility must be satisfied before final approval.");
  if (!approved && !notes.trim()) throw new Error("Enter a reason for declining the application.");
  return {
    ...record,
    ...(approved ? { belt: application.target, since: today, verified: undefined } : {}),
    applications: record.applications.map((item) => item === application
      ? { ...item, decision: { approved, notes: notes.trim(), by: official, at: now.toISOString() } } : item),
  };
}
