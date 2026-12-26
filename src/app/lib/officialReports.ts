import type { Tournament } from "../components/TournamentDialog";
import { getActivityEntrants, summarizeResults, type MedalWeights, type ResultBook } from "./competitionResults";
import { scheduleSource, type ScheduleDraft } from "./matchSchedule";
import type { TournamentDrawSettings } from "./competitionDraw";
import { athleteStandings, buildRankingSnapshot } from "./publishedRankings";
import { divisionLabel, type Registration } from "./registrations";

export const registrationStatuses: Record<Registration["status"], string> = {
  approved: "Registered", removed: "Removed", rejected: "Rejected", correction_needed: "Needs correction",
};

interface ReportFilters {
  from: string;
  to: string;
  tournament: string;
  division: string;
}

export function officialReport(
  tournaments: Tournament[], registrations: Registration[], books: Record<string, ResultBook>,
  drafts: Record<string, ScheduleDraft>, draws: Record<string, TournamentDrawSettings>, weights: MedalWeights, filters: ReportFilters,
) {
  const indexed = new Map(tournaments.map(({ id, name, registrationName, date, endDate, status }) =>
    [id, { id, name, registrationName, date, endDate, status: String(status) }]));
  for (const [id, book] of Object.entries(books)) {
    if (indexed.has(id)) continue;
    const dates = book.activities.map((row) => row.date).sort();
    indexed.set(id, { id, name: book.tournament, registrationName: undefined, date: dates[0] ?? "",
      endDate: dates[dates.length - 1] ?? "", status: "Archived" });
  }
  const included = [...indexed.values()].filter((item) =>
    (!filters.tournament || item.id === filters.tournament) &&
    (!filters.from || (item.endDate || item.date) >= filters.from) && (!filters.to || item.date <= filters.to));
  const availableDivisions = new Set<string>();
  const scopedEntries: { tournament: string; entry: Registration }[] = [];
  const scopedBooks: ResultBook[] = [];
  const fullBooks: ResultBook[] = [];
  const activityCounts = new Map<string, { scheduled: number; recorded: number }>();
  const results: CsvCell[][] = [];
  const tournamentRows = included.map((item) => {
    const allEntries = registrations.filter((entry) => entry.tournament === (item.registrationName ?? item.name));
    const entries = allEntries.filter((entry) => !filters.division || divisionLabel(entry) === filters.division);
    for (const entry of allEntries) availableDivisions.add(divisionLabel(entry));
    for (const entry of entries) scopedEntries.push({ tournament: item.name, entry });
    const book = books[item.id];
    const draft = drafts[item.id];
    const validDraft = draft && (book ? draft.source === book.source : draft.source === scheduleSource(allEntries, item, draws[item.id]));
    const draftById = new Map(validDraft ? draft.activities.map((row) => [row.id, row]) : []);
    const allActivities = book?.activities.map((row) => ({
      ...row, date: draftById.get(row.id)?.date ?? row.date,
    })) ?? [...draftById.values()];
    for (const row of allActivities) availableDivisions.add(row.division);
    const activities = allActivities.filter((row) => !filters.division || row.division === filters.division);
    const recorded = activities.filter((row) => book?.outcomes[row.id]);
    for (const row of activities) {
      const count = activityCounts.get(row.division) ?? { scheduled: 0, recorded: 0 };
      count.scheduled++;
      if (book?.outcomes[row.id]) count.recorded++;
      activityCounts.set(row.division, count);
    }
    if (book) {
      fullBooks.push(book);
      scopedBooks.push({ ...book, activities });
      for (const row of recorded) {
        const outcome = book.outcomes[row.id];
        const entrants = getActivityEntrants(book, row);
        const winner = outcome.event === "Kyorugi" ? entrants.find((entry) => entry?.id === outcome.winnerId)?.athleteName ?? "" : "";
        results.push([item.name, row.id, row.division, row.date, entrants.map((entry) => entry?.athleteName ?? "").join(" vs "),
          outcome.event === "Kyorugi" ? outcome.scores.join("–") : outcome.score, winner,
          outcome.event === "Kyorugi" ? outcome.method : "", outcome.recordedBy, outcome.recordedAt]);
      }
    }
    const approved = entries.filter((entry) => entry.status === "approved");
    return { ...item, registrations: entries.length, approved: approved.length,
      teams: new Set(approved.map((entry) => entry.team)).size, scheduled: activities.length, recorded: recorded.length };
  }).filter((row) => !filters.division || row.registrations || row.scheduled);

  const byStatus = Object.entries(registrationStatuses).map(([status, label]) => ({
    label, count: scopedEntries.filter(({ entry }) => entry.status === status).length,
  }));
  const approved = scopedEntries.filter(({ entry }) => entry.status === "approved");
  const byDivision = [...new Set([...scopedEntries.map(({ entry }) => divisionLabel(entry)), ...activityCounts.keys()])]
    .sort().map((division) => ({
      division,
      registrations: scopedEntries.filter(({ entry }) => divisionLabel(entry) === division).length,
      approved: approved.filter(({ entry }) => divisionLabel(entry) === division).length,
      ...(activityCounts.get(division) ?? { scheduled: 0, recorded: 0 }),
    }));
  const byMonth = [...new Set(scopedEntries.map(({ entry }) => entry.submittedAt.slice(0, 7)))].filter(Boolean).sort()
    .map((month) => ({ month, registrations: scopedEntries.filter(({ entry }) => entry.submittedAt.startsWith(month)).length }));
  const medals = summarizeResults(scopedBooks, weights).teams.filter((row) => row.total > 0);
  const rankings = athleteStandings(buildRankingSnapshot(fullBooks, weights).snapshot)
    .filter((row) => !filters.division || row.division === filters.division);
  return {
    tournaments: [...indexed.values()], availableDivisions: [...availableDivisions].sort(), tournamentRows,
    scopedEntries, approved, byStatus, byDivision, byMonth, medals, rankings, results,
    scheduled: tournamentRows.reduce((total, row) => total + row.scheduled, 0),
    recorded: tournamentRows.reduce((total, row) => total + row.recorded, 0),
  };
}

type CsvCell = string | number;
export function encodeReportCsv(rows: CsvCell[][]) {
  return rows.map((row) => row.map((value) => {
    const cell = typeof value === "string" && /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : String(value);
    return '"' + cell.replace(/"/g, '""') + '"';
  }).join(",")).join("\r\n");
}
