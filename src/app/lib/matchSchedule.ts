import { buildBracket, getRoundLabel, seedParticipants, type TournamentDrawSettings } from "./competitionDraw";
import { competitorKey, divisionLabel, type Registration } from "./registrations";

export interface ScheduleSettings {
  start: string;
  end: string;
  areas: number;
  matchMinutes: number;
  performanceMinutes: number;
}

export interface SourceActivity {
  id: string;
  division: string;
  event: "Kyorugi" | "Poomsae";
  round: string;
  competitors: string;
  athleteKeys: string[];
  predecessors: string[];
  duration: number;
  entrants: ({ athleteId: number } | { winnerOf: string })[];
  bracketMatchId?: number;
  forms?: string[];
  placementOnLoss?: number;
}

export interface ScheduledActivity extends SourceActivity {
  date: string;
  area: number;
  start: number;
}

export interface ScheduleDraft {
  settings: ScheduleSettings;
  activities: ScheduledActivity[];
  source: string;
  drawSettings?: TournamentDrawSettings;
}

interface TournamentWindow {
  date: string;
  endDate: string;
}

export const defaultSettings: ScheduleSettings = {
  start: "09:00", end: "17:00", areas: 2, matchMinutes: 15, performanceMinutes: 10,
};

const REST_MINUTES = 20;
const DAY_MINUTES = 1440;

export function toMinutes(time: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function formatTime(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((value) => String(value).padStart(2, "0")).join(":");
}

function absoluteStart(row: ScheduledActivity) {
  return Date.parse(row.date) / 60000 + row.start;
}

function approvedDivisions(registrations: Registration[]) {
  const groups = new Map<string, Registration[]>();
  for (const entry of registrations) {
    if (entry.status !== "approved") continue;
    const label = divisionLabel(entry);
    const entries = groups.get(label) ?? [];
    entries.push(entry);
    groups.set(label, entries);
  }

  return groups;
}

export function scheduleDivisions(registrations: Registration[]) {
  const groups = approvedDivisions(registrations);
  const eligible = [...groups.keys()].filter(label => label.startsWith("Poomsae") || groups.get(label)!.length >= 2);
  return { eligible, excluded: groups.size - eligible.length };
}

export function sourceActivities(
  registrations: Registration[], settings: ScheduleSettings, drawSettings: TournamentDrawSettings = {},
) {
  const groups = approvedDivisions(registrations);
  const activities: SourceActivity[] = [];
  let matchNumber = 0;
  let performanceNumber = 0;
  for (const [division, entries] of groups) {
    const athleteKeys = new Map(entries.map(entry => [entry.id, competitorKey(entry)]));
    if (division.startsWith("Poomsae")) {
      entries.forEach((entry, index) => activities.push({
        id: `P-${++performanceNumber}`, event: "Poomsae", division,
        round: `Performance ${index + 1}`, competitors: entry.athleteName,
        athleteKeys: [athleteKeys.get(entry.id)!],
        predecessors: index ? [activities[activities.length - 1].id] : [],
        duration: settings.performanceMinutes,
        entrants: [{ athleteId: entry.id }],
        forms: drawSettings[division]?.forms,
      }));
      continue;
    }

    if (entries.length < 2) continue;
    const matches = buildBracket(seedParticipants(entries, drawSettings[division]?.seedOrder));
    const totalRounds = matches[matches.length - 1].round;
    const bySlot = new Map<string, SourceActivity>();
    for (const match of matches) {
      if (match.isBye) continue;
      const previous = [0, 1].map((side) => bySlot.get(`${match.round - 1}:${match.position * 2 + side}`));
      const participants = [match.participant1, match.participant2];
      const activity: SourceActivity = {
        id: `M-${++matchNumber}`, event: "Kyorugi", division,
        round: getRoundLabel(match.round, totalRounds, 2 ** totalRounds),
        competitors: participants.map((participant, side) =>
          participant?.name ?? `Winner of ${previous[side]!.id}`).join(" vs "),
        athleteKeys: participants.flatMap((participant, side) =>
          participant ? [athleteKeys.get(participant.id)!] : previous[side]!.athleteKeys),
        predecessors: previous.flatMap((item) => item ? [item.id] : []),
        duration: settings.matchMinutes,
        bracketMatchId: match.id,
        placementOnLoss: 2 ** (totalRounds - match.round) + 1,
        entrants: participants.map((participant, side) => participant
          ? { athleteId: participant.id } : { winnerOf: previous[side]!.id }),
      };
      bySlot.set(`${match.round}:${match.position}`, activity);
      activities.push(activity);
    }
  }
  return activities;
}

export function scheduleSource(
  registrations: Registration[], tournament: TournamentWindow, drawSettings: TournamentDrawSettings = {},
) {
  const approved = registrations.filter((entry) => entry.status === "approved");
  const roster = approved.map(({ id, athleteName, team, division, weight }) => [id, athleteName, team, division, weight]);
  const overrides = [...new Set(approved.map(divisionLabel))].sort().flatMap<[string, string[] | number[]]>((division) => {
    const settings = drawSettings[division];
    if (!settings) return [];
    if (division.startsWith("Poomsae")) return settings.forms?.length ? [[division, settings.forms]] : [];
    const entries = approved.filter((entry) => divisionLabel(entry) === division);
    const seeded = seedParticipants(entries, settings.seedOrder).map(({ id }) => id);
    return seeded.some((id, index) => id !== entries[index].id) ? [[division, seeded]] : [];
  });
  const source = [tournament.date, tournament.endDate, roster];
  return JSON.stringify(overrides.length ? [...source, overrides] : source);
}

function pairConflict(row: ScheduledActivity, other: ScheduledActivity) {
  const start = absoluteStart(row);
  const otherStart = absoluteStart(other);
  const end = start + row.duration;
  const otherEnd = otherStart + other.duration;
  const overlap = start < otherEnd && otherStart < end;
  const rest = row.event === "Kyorugi" ? REST_MINUTES : 0;
  if (row.predecessors.includes(other.id) && start < otherEnd + rest)
    return `${row.id} must follow ${other.id}${rest ? " with 20 minutes of rest" : ""}.`;
  if (other.predecessors.includes(row.id) && otherStart < end + rest)
    return `${other.id} must follow ${row.id}${rest ? " with 20 minutes of rest" : ""}.`;
  if (overlap && row.area === other.area) return `Area overlaps ${other.id}.`;
  if (!row.athleteKeys.some((key) => other.athleteKeys.includes(key))) return;
  if (overlap) return `Athlete assignment overlaps ${other.id}.`;
  if (rest && other.event === "Kyorugi" && Math.max(start - otherEnd, otherStart - end) < rest)
    return `An athlete needs 20 minutes of rest between ${row.id} and ${other.id}.`;
}

export function assignmentError(
  row: ScheduledActivity, rows: ScheduledActivity[], settings: ScheduleSettings, tournament: TournamentWindow,
) {
  if (!row.date || row.date < tournament.date || row.date > tournament.endDate)
    return "Choose a date within the tournament.";
  if (!Number.isInteger(row.area) || row.area < 1 || row.area > settings.areas)
    return "Choose an active competition area.";
  if (!Number.isFinite(row.start) || row.start < toMinutes(settings.start) ||
      row.start + row.duration > toMinutes(settings.end))
    return "The entire activity must fit within competition hours.";
  for (const other of rows) {
    if (row.id === other.id) continue;
    const error = pairConflict(row, other);
    if (error) return error;
  }
}

export function generateSchedule(
  registrations: Registration[], tournament: TournamentWindow, settings: ScheduleSettings,
  drawSettings?: TournamentDrawSettings,
): ScheduleDraft {
  const dayStart = toMinutes(settings.start);
  const dayEnd = toMinutes(settings.end);
  if (!(dayStart < dayEnd)) throw new Error("Competition hours must end after they start.");
  const first = Date.parse(tournament.date) / 60000;
  const last = Date.parse(tournament.endDate) / 60000;
  if (!(first <= last)) throw new Error("The tournament needs a valid date range.");
  const activities: ScheduledActivity[] = [];
  const slots = sourceActivities(registrations, settings, drawSettings);
  if (!slots.length) throw new Error("No approved entries can be scheduled. Kyorugi needs two per division.");
  for (const activity of slots) {
    const assignment = findSlot(activity);
    if (!assignment) throw new Error(`No valid slot for ${activity.id}. Increase the available hours or areas and try again.`);
    activities.push(assignment);
  }
  return { settings, activities, drawSettings, source: scheduleSource(registrations, tournament, drawSettings) };

  function findSlot(activity: SourceActivity) {
    const earliest = activities.reduce((time, row) => activity.predecessors.includes(row.id)
      ? Math.max(time, absoluteStart(row) + row.duration + (activity.event === "Kyorugi" ? REST_MINUTES : 0))
      : time, first + dayStart);
    for (let day = Math.floor(earliest / DAY_MINUTES) * DAY_MINUTES; day <= last; day += DAY_MINUTES) {
      const date = new Date(day * 60000).toISOString().slice(0, 10);
      for (let start = Math.max(dayStart, earliest - day); start + activity.duration <= dayEnd; start++) {
        for (let area = 1; area <= settings.areas; area++) {
          const candidate = { ...activity, date, start, area };
          if (!activities.some((row) => pairConflict(candidate, row))) return candidate;
        }
      }
    }
  }
}

export interface PublishedSchedule {
  tournament: string;
  publishedAt?: string;
  activities: (Omit<ScheduledActivity, "athleteKeys" | "predecessors" | "entrants" | "bracketMatchId" | "placementOnLoss"> & {
    participants?: { athleteId: string; team: string }[];
    previousMatches?: string[];
  })[];
}

export function publicScheduleRows(rows: ScheduledActivity[], entries: Registration[]): PublishedSchedule["activities"] {
  const approvedById = new Map(entries.filter(entry => entry.status === "approved").map(entry => [entry.id, entry]));
  return rows.map(({ athleteKeys, predecessors, entrants, bracketMatchId, placementOnLoss, ...row }) => ({
    ...row,
    participants: entrants.flatMap(entrant => {
      const entry = "athleteId" in entrant ? approvedById.get(entrant.athleteId) : undefined;
      return entry?.athleteId ? [{ athleteId: entry.athleteId, team: entry.team }] : [];
    }),
    previousMatches: predecessors,
  }));
}

export function publishedAthleteSchedule(schedule: PublishedSchedule | undefined, athlete: { athleteId: string; team: string }) {
  const rows = schedule?.activities ?? [];
  const direct = new Set(rows.filter(row => row.participants?.some(entry =>
    entry.athleteId === athlete.athleteId && entry.team === athlete.team)).map(row => row.id));
  const path = new Set(direct);
  for (let pass = 0; pass < rows.length; pass++) {
    const size = path.size;
    for (const row of rows) {
      if (row.previousMatches?.some(id => path.has(id))) path.add(row.id);
    }
    if (path.size === size) break;
  }
  return rows.filter(row => path.has(row.id)).map(row => ({ ...row, confirmed: direct.has(row.id) }));
}

export function readScheduleData<T>(key: string): Record<string, T> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export const publishedScheduleKey = "tkd-published-schedules";
export const draftScheduleKey = "tkd-schedule-drafts";
