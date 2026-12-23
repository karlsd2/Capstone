import type { TournamentDrawSettings } from "./competitionDraw";
import { scheduleSource, sourceActivities, type ScheduleDraft, type ScheduledActivity } from "./matchSchedule";
import { getPlacementPoints, type RankingDiscipline } from "./ranking";
import { competitorKey, type Registration } from "./registrations";

export const resultsKey = "tkd-competition-results";
export const matchMethods = ["Points", "Referee Stops Contest", "Withdrawal", "Disqualification"] as const;
type MatchMethod = typeof matchMethods[number];

interface Audit {
  recordedBy: string;
  recordedAt: string;
  notes: string;
}

export type Outcome = Audit & (
  { event: "Kyorugi"; winnerId: number; scores: [number, number]; method: MatchMethod }
  | { event: "Poomsae"; score: number; tieOrder?: number }
);

export interface ResultBook {
  tournament: string;
  source: string;
  drawSettings?: TournamentDrawSettings;
  activities: ScheduledActivity[];
  athletes: Registration[];
  outcomes: Record<string, Outcome>;
}

export function createResultBook(
  tournament: { name: string; date: string; endDate: string }, entries: Registration[], draft?: ScheduleDraft, drawSettings?: TournamentDrawSettings,
): ResultBook | undefined {
  if (!draft || draft.source !== scheduleSource(entries, tournament, drawSettings)) return;
  // Reconstruct entrant references for drafts saved before result entry was added.
  const source = new Map(sourceActivities(entries, draft.settings, draft.drawSettings).map((row) => [row.id, row]));
  return {
    tournament: tournament.name,
    source: draft.source,
    drawSettings: draft.drawSettings,
    athletes: entries.filter((entry) => entry.status === "approved"),
    activities: draft.activities.flatMap((row) => {
      const activity = source.get(row.id);
      return activity ? [{ ...row, ...activity }] : [];
    }),
    outcomes: {},
  };
}

export function getActivityEntrants(book: ResultBook, activity: ScheduledActivity) {
  return activity.entrants.map((slot) => {
    const prior = "winnerOf" in slot ? book.outcomes[slot.winnerOf] : undefined;
    const id = "athleteId" in slot ? slot.athleteId : prior?.event === "Kyorugi" ? prior.winnerId : undefined;
    return book.athletes.find((athlete) => athlete.id === id);
  });
}

function hasRecordedDependent(book: ResultBook, id: string) {
  const affected = new Set([id]);
  for (const row of book.activities) {
    if (row.event === "Kyorugi" && row.predecessors.some((source) => affected.has(source))) {
      if (book.outcomes[row.id]) return true;
      affected.add(row.id);
    }
  }
  return false;
}

export function updateOutcome(book: ResultBook, row: ScheduledActivity, outcome?: Outcome): ResultBook {
  const prior = book.outcomes[row.id];
  if (prior?.event === "Kyorugi" &&
      (outcome?.event !== "Kyorugi" || prior.winnerId !== outcome.winnerId) &&
      hasRecordedDependent(book, row.id)) {
    throw new Error("Clear the recorded results in the dependent rounds before changing this winner.");
  }

  const outcomes = { ...book.outcomes };
  if (!outcome) {
    delete outcomes[row.id];
    return { ...book, outcomes };
  }
  if (outcome.event !== row.event) throw new Error("Choose the result type for this activity.");
  const entrants = getActivityEntrants(book, row);
  if (entrants.some((athlete) => !athlete)) throw new Error("Record the preceding bout results first.");
  if (outcome.event === "Kyorugi") {
    const [blue, red] = outcome.scores;
    if (![blue, red].every((score) => Number.isInteger(score) && score >= 0))
      throw new Error("Enter non-negative whole-number scores.");
    if (!entrants.some((athlete) => athlete?.id === outcome.winnerId))
      throw new Error("Select the confirmed winner.");
    if (outcome.method === "Points" && (blue === red || entrants[blue > red ? 0 : 1]?.id !== outcome.winnerId))
      throw new Error("The points winner must have the higher score.");
  } else {
    if (!Number.isFinite(outcome.score) || outcome.score < 0 || outcome.score > 10)
      throw new Error("Enter the official judge score from 0 to 10.");
    if (outcome.tieOrder !== undefined && (!Number.isInteger(outcome.tieOrder) || outcome.tieOrder < 1))
      throw new Error("Enter a positive whole number for the official tie-break order.");
  }
  outcomes[row.id] = outcome;
  return { ...book, outcomes };
}

export interface Placement {
  athlete: Registration;
  division: string;
  discipline: RankingDiscipline;
  place: number;
  points: number;
}

export function getPlacements(book: ResultBook) {
  const placements: Placement[] = [];
  const divisions = new Map<string, ScheduledActivity[]>();
  for (const activity of book.activities) {
    const group = divisions.get(activity.division) ?? [];
    group.push(activity);
    divisions.set(activity.division, group);
  }
  for (const [division, rows] of divisions) {
    if (rows[0].event === "Kyorugi") {
      for (const row of rows) {
        const outcome = book.outcomes[row.id];
        if (outcome?.event !== "Kyorugi" || !row.placementOnLoss) continue;
        const athletes = getActivityEntrants(book, row);
        const loser = athletes.find((athlete) => athlete?.id !== outcome.winnerId);
        const winner = athletes.find((athlete) => athlete?.id === outcome.winnerId);
        if (loser) award(loser, row.placementOnLoss, "Kyorugi", rows.length + 1, division);
        if (row.placementOnLoss === 2 && winner) award(winner, 1, "Kyorugi", rows.length + 1, division);
      }
      continue;
    }

    const scores = rows.flatMap((row) => {
      const outcome = book.outcomes[row.id];
      const [athlete] = getActivityEntrants(book, row);
      return outcome?.event === "Poomsae" && athlete ? [{ athlete, ...outcome }] : [];
    }).sort((a, b) => b.score - a.score || (a.tieOrder ?? 0) - (b.tieOrder ?? 0));
    if (scores.length !== rows.length || scores.some((score, index) => {
      const previous = scores[index - 1];
      return previous?.score === score.score &&
        (!previous.tieOrder || !score.tieOrder || previous.tieOrder === score.tieOrder);
    })) continue;
    const discipline = /freestyle/i.test(division) ? "Freestyle Poomsae" : "Recognized Poomsae";
    scores.forEach(({ athlete }, index) => award(athlete, index + 1, discipline, rows.length, division));
  }
  return placements;

  function award(athlete: Registration, place: number, discipline: RankingDiscipline, participants: number, division: string) {
    placements.push({ athlete, division, discipline, place, points: getPlacementPoints({ discipline, participants, placement: place }) });
  }
}

const emptyMedals = () => ({ gold: 0, silver: 0, bronze: 0 });
const medalColors = ["gold", "silver", "bronze"] as const;

export const defaultMedalWeights = { gold: 3, silver: 2, bronze: 1 };
export type MedalWeights = typeof defaultMedalWeights;

export function summarizeResults(books: ResultBook[], weights = defaultMedalWeights) {
  const weightCents = {
    gold: Math.round(weights.gold * 100),
    silver: Math.round(weights.silver * 100),
    bronze: Math.round(weights.bronze * 100),
  };
  const athletes = new Map<string, ReturnType<typeof emptyMedals> & {
    name: string; team: string; belt: string; wins: number; losses: number; points: number;
  }>();
  const teams = new Map<string, ReturnType<typeof emptyMedals> & { team: string; wins: number; losses: number }>();
  const belts = new Map<string, ReturnType<typeof emptyMedals>>();
  const headToHead = new Map<string, { first: string; second: string; firstWins: number; secondWins: number }>();

  function athleteRow(entry: Registration) {
    const key = competitorKey(entry);
    const row = athletes.get(key) ?? {
      name: entry.athleteName, team: entry.team, belt: entry.belt,
      wins: 0, losses: 0, points: 0, ...emptyMedals(),
    };
    athletes.set(key, row);
    return row;
  }

  function teamRow(team: string) {
    const row = teams.get(team) ?? { team, wins: 0, losses: 0, ...emptyMedals() };
    teams.set(team, row);
    return row;
  }

  for (const book of books) {
    for (const row of book.activities) {
      const outcome = book.outcomes[row.id];
      if (outcome?.event !== "Kyorugi") continue;
      const entrants = getActivityEntrants(book, row);
      const winner = entrants.find((athlete) => athlete?.id === outcome.winnerId);
      const loser = entrants.find((athlete) => athlete?.id !== outcome.winnerId);
      if (!winner || !loser) continue;
      athleteRow(winner).wins++;
      athleteRow(loser).losses++;
      teamRow(winner.team).wins++;
      teamRow(loser.team).losses++;
      if (winner.team === loser.team) continue;
      const [first, second] = [winner.team, loser.team].sort();
      const key = JSON.stringify([first, second]);
      const record = headToHead.get(key) ?? { first, second, firstWins: 0, secondWins: 0 };
      if (winner.team === first) record.firstWins++;
      else record.secondWins++;
      headToHead.set(key, record);
    }
    for (const { athlete, place, points } of getPlacements(book)) {
      const athleteStats = athleteRow(athlete);
      athleteStats.points += points;
      const medal = medalColors[place - 1];
      if (!medal) continue;
      athleteStats[medal]++;
      teamRow(athlete.team)[medal]++;
      const belt = belts.get(athlete.belt) ?? emptyMedals();
      belt[medal]++;
      belts.set(athlete.belt, belt);
    }
  }

  return {
    athletes: [...athletes.values()].filter((row) => row.points > 0)
      .map((row) => ({ ...row, points: Number(row.points.toFixed(2)) }))
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
      .map((row, index) => ({ ...row, rank: index + 1 })),
    teams: [...teams.values()].map((row) => ({
      ...row, total: row.gold + row.silver + row.bronze,
      points: (row.gold * weightCents.gold + row.silver * weightCents.silver + row.bronze * weightCents.bronze) / 100,
    })).sort((a, b) => b.points - a.points || b.gold - a.gold || b.silver - a.silver ||
      b.bronze - a.bronze || a.team.localeCompare(b.team)).map((row, index) => ({ ...row, rank: index + 1 })),
    belts: [...belts].map(([belt, medals]) => ({ belt, ...medals })),
    headToHead: [...headToHead.values()],
  };
}
