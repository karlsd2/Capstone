import { getPlacements, summarizeResults, type MedalWeights, type ResultBook } from "./competitionResults";
import type { RankingDiscipline } from "./ranking";
import { dateKey } from "./tournamentCalendar";

import { competitorKey } from "./registrations";
export const rankingsKey = "tkd-published-rankings";
export const disciplines: RankingDiscipline[] = ["Kyorugi", "Recognized Poomsae", "Freestyle Poomsae"];

interface RankingAward {
  athleteId?: string;
  name: string;
  team: string;
  division: string;
  discipline: RankingDiscipline;
  earnedOn: string;
  points: number;
}

type TeamStanding = ReturnType<typeof summarizeResults>["teams"][number];

export interface RankingSnapshot {
  publishedAt: string;
  awards: RankingAward[];
  teams: TeamStanding[];
  weights: MedalWeights;
}

export function rankingPointsOn(points: number, discipline: RankingDiscipline, earnedOn: string, asOf: string) {
  if (asOf < earnedOn) return 0;
  const years = Number(asOf.slice(0, 4)) - Number(earnedOn.slice(0, 4)) -
    (asOf.slice(5) < earnedOn.slice(5) ? 1 : 0);
  return points * (discipline === "Kyorugi" ? Math.max(0, 1 - years / 2) : Math.max(0, 1 - years / 4));
}

export function buildRankingSnapshot(books: ResultBook[], weights: MedalWeights, now = new Date()) {
  const today = dateKey(now);
  const awards: RankingAward[] = [];
  const completed = books.filter((book) => {
    if (!book.activities.length || book.activities.some((row) => !book.outcomes[row.id])) return false;
    const earnedOn = book.activities.reduce((latest, row) => row.date > latest ? row.date : latest, "");
    if (earnedOn > today) return false;
    const placements = getPlacements(book);
    const kyorugiDivisions = new Set(book.activities.filter((row) => row.event === "Kyorugi").map((row) => row.division));
    if (placements.length !== book.activities.length + kyorugiDivisions.size) return false;
    awards.push(...placements.filter((placement) => placement.points > 0).map(({ athlete, division, discipline, points }) => ({
      athleteId: athlete.athleteId, name: athlete.athleteName, team: athlete.team, division, discipline, points, earnedOn,
    })));
    return true;
  });
  return {
    snapshot: { awards, teams: summarizeResults(completed, weights).teams.filter((row) => row.total > 0), weights, publishedAt: now.toISOString() },
    complete: completed.length,
    pending: books.length - completed.length,
  };
}

export function athleteStandings(snapshot: RankingSnapshot, asOf = dateKey(new Date())) {
  const groups = new Map<string, Map<string, Omit<RankingAward, "earnedOn">>>();
  for (const { athleteId, name, team, division, discipline, points, earnedOn } of snapshot.awards) {
    const active = rankingPointsOn(points, discipline, earnedOn, asOf);
    if (active <= 0) continue;
    const groupKey = JSON.stringify([discipline, division]);
    const group = groups.get(groupKey) ?? new Map();
    const athleteKey = competitorKey({ team, athleteId, athleteName: name });
    const athlete = group.get(athleteKey) ?? { athleteId, name, team, division, discipline, points: 0 };
    athlete.points += active;
    group.set(athleteKey, athlete);
    groups.set(groupKey, group);
  }
  return [...groups.values()].flatMap((group) => [...group.values()]
    .map((row) => ({ ...row, points: Number(row.points.toFixed(2)) }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name) || a.team.localeCompare(b.team))
    .map((row, index) => ({ ...row, rank: index + 1 })));
}

export function readPublishedRankings(): RankingSnapshot | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(rankingsKey) ?? "null");
    return value && Array.isArray(value.awards) && Array.isArray(value.teams) ? value : undefined;
  } catch {
    return undefined;
  }
}
