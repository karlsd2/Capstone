import { getActivityEntrants, getPlacements, type ResultBook } from "./competitionResults";
import { publishedScheduleKey, readScheduleData, type PublishedSchedule } from "./matchSchedule";
import type { RankingDiscipline } from "./ranking";

export const resultsPublicationKey = "tkd-published-competition-results";

interface AthleteResult {
  athlete: string;
  athleteId?: string;
  team: string;
  division: string;
  discipline: RankingDiscipline;
}

export type PublishedOutcome = AthleteResult & { activity: string; date: string; round: string } & (
  { event: "Kyorugi"; won: boolean; opponent: string; scores: [number, number]; method: string }
  | { event: "Poomsae"; score: number }
);

export interface PublishedPlacement extends AthleteResult {
  place: number;
  points: number;
}

export interface PublishedResults {
  tournament: string;
  publishedAt: string;
  outcomes: PublishedOutcome[];
  placements: PublishedPlacement[];
}

export function readPublishedResults() {
  return readScheduleData<PublishedResults>(resultsPublicationKey);
}

export function resultPublication(book: ResultBook): Omit<PublishedResults, "publishedAt"> {
  const outcomes: PublishedOutcome[] = [];
  for (const row of book.activities) {
    const outcome = book.outcomes[row.id];
    if (!outcome || outcome.event !== row.event) continue;
    const entrants = getActivityEntrants(book, row);
    const activity = { activity: row.id, date: row.date, round: row.round, division: row.division };
    if (outcome.event === "Kyorugi") {
      const [first, second] = entrants;
      if (!first || !second) continue;
      [first, second].forEach((athlete, side) => {
        outcomes.push({
          ...activity, event: "Kyorugi", discipline: "Kyorugi", won: athlete.id === outcome.winnerId,
          athlete: athlete.athleteName, athleteId: athlete.athleteId, team: athlete.team,
          opponent: side === 0 ? second.athleteName : first.athleteName,
          scores: side === 0 ? outcome.scores : [outcome.scores[1], outcome.scores[0]],
          method: outcome.method,
        });
      });
    } else {
      const [athlete] = entrants;
      if (athlete) outcomes.push({
        ...activity, event: "Poomsae", discipline: /freestyle/i.test(row.division) ? "Freestyle Poomsae" : "Recognized Poomsae",
        athlete: athlete.athleteName, athleteId: athlete.athleteId, team: athlete.team, score: outcome.score,
      });
    }
  }
  const placements = getPlacements(book).map(({ athlete, division, discipline, place, points }) => ({
    athlete: athlete.athleteName, athleteId: athlete.athleteId, team: athlete.team, division, discipline, place, points,
  }));
  return { tournament: book.tournament, outcomes, placements };
}

export function publishResults(id: string, snapshot: Omit<PublishedResults, "publishedAt">) {
  const publications = readPublishedResults();
  // Publish an empty update only when retracting the last recorded result.
  if (!snapshot.outcomes.length && !publications[id]) return;
  const entry = { ...snapshot, publishedAt: new Date().toISOString() };
  localStorage.setItem(resultsPublicationKey, JSON.stringify({ ...publications, [id]: entry }));
  return entry;
}

// Resolve completed bracket slots for display without modifying published schedule snapshots.
export function publishedCompetitionSchedules() {
  const schedules = readScheduleData<PublishedSchedule>(publishedScheduleKey);
  const publications = readPublishedResults();
  for (const [id, schedule] of Object.entries(schedules)) {
    const results = publications[id];
    if (!results) continue;
    const winners = new Map(results.outcomes.flatMap(row =>
      row.event === "Kyorugi" && row.won ? [[row.activity, row] as const] : []));
    for (const row of schedule.activities) {
      if (row.event !== "Kyorugi" || !row.previousMatches?.length) continue;
      const remaining: string[] = [];
      for (const match of row.previousMatches) {
        const winner = winners.get(match);
        if (!winner) {
          remaining.push(match);
          continue;
        }
        row.competitors = row.competitors.split(" vs ").map(slot =>
          slot === "Winner of " + match ? winner.athlete : slot).join(" vs ");
        if (winner.athleteId) {
          row.participants = [...row.participants ?? [], { athleteId: winner.athleteId, team: winner.team }];
        }
      }
      row.previousMatches = remaining;
    }
  }
  return schedules;
}

export function teamPublishedResults(team: string) {
  return Object.entries(readPublishedResults()).flatMap(([id, publication]) => {
    const outcomes = publication.outcomes.filter(row => row.team === team);
    const placements = publication.placements.filter(row => row.team === team);
    return outcomes.length || placements.length ? [{ id, ...publication, outcomes, placements }] : [];
  });
}
