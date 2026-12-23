import type { Registration } from "./registrations";

export interface Participant {
  id: number;
  name: string;
  team: string;
  belt: string;
  seed: number;
}

export interface Match {
  id: number;
  round: number;
  position: number;
  participant1?: Participant;
  participant2?: Participant;
  winner?: Participant;
  score1?: number;
  score2?: number;
  isBye?: boolean;
}

export interface DivisionDrawSettings {
  seedOrder?: number[];
  forms?: string[];
}

export type TournamentDrawSettings = Record<string, DivisionDrawSettings>;
export const drawSettingsKey = "tkd-competition-draws";

export function seedParticipants(entries: Registration[], seedOrder: number[] = []): Participant[] {
  const approved = entries.filter((entry) => entry.status === "approved");
  const order = new Map(seedOrder.map((id, index) => [id, index]));
  return approved
    .sort((a, b) => (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size))
    .map((entry, index) => ({
      id: entry.id, name: entry.athleteName, team: entry.team, belt: entry.belt, seed: index + 1,
    }));
}

export function getBracketSize(count: number) {
  return count ? 2 ** Math.ceil(Math.log2(count)) : 0;
}

function getSeedOrder(size: number) {
  let order = [1, 2];
  while (order.length < size) {
    const nextSize = order.length * 2;
    order = order.flatMap((seed) => [seed, nextSize + 1 - seed]);
  }
  return order;
}

export function getRoundLabel(round: number, totalRounds: number, bracketSize: number) {
  if (round === totalRounds) return "Final";
  if (round === totalRounds - 1) return "Semifinals";
  if (round === totalRounds - 2) return "Quarterfinals";
  return `Round of ${bracketSize / 2 ** (round - 1)}`;
}

export function placeWinner(source: Match, winner: Participant, currentMatches: Match[]) {
  const nextRound = source.round + 1;
  const nextPosition = Math.floor(source.position / 2);
  return currentMatches.map((match) => {
    if (match.round !== nextRound || match.position !== nextPosition) return match;
    return source.position % 2 === 0
      ? { ...match, participant1: winner }
      : { ...match, participant2: winner };
  });
}

export function buildBracket(approvedParticipants: Participant[]) {
  const bracketSize = getBracketSize(approvedParticipants.length);
  if (bracketSize < 2) return [];
  const totalRounds = Math.log2(bracketSize);
  const seedOrder = getSeedOrder(bracketSize);
  const slots = seedOrder.map((seed) =>
    approvedParticipants.find((participant) => participant.seed === seed),
  );
  let nextMatches: Match[] = [];
  let matchId = 1;

  for (let round = 1; round <= totalRounds; round += 1) {
    const count = bracketSize / 2 ** round;
    for (let position = 0; position < count; position += 1) {
      nextMatches.push({
        id: matchId,
        round,
        position,
        participant1: round === 1 ? slots[position * 2] : undefined,
        participant2: round === 1 ? slots[position * 2 + 1] : undefined,
      });
      matchId += 1;
    }
  }

  nextMatches
    .filter(
      (match) =>
        match.round === 1 &&
        Boolean(match.participant1) !== Boolean(match.participant2),
    )
    .forEach((byeMatch) => {
      const winner = byeMatch.participant1 ?? byeMatch.participant2;
      if (!winner) return;
      nextMatches = nextMatches.map((match) =>
        match.id === byeMatch.id
          ? { ...match, winner, isBye: true }
          : match,
      );
      nextMatches = placeWinner(byeMatch, winner, nextMatches);
    });

  return nextMatches;
}
