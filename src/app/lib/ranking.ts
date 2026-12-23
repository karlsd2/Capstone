export type RankingDiscipline =
  | "Kyorugi"
  | "Recognized Poomsae"
  | "Freestyle Poomsae";

export interface RankingResult {
  discipline: RankingDiscipline;
  placement: number;
  participants: number;
}

export function getPlacementPoints({
  discipline,
  placement,
  participants,
}: RankingResult) {
  const reducedField = participants < 8;

  if (discipline === "Freestyle Poomsae") {
    const fullFieldPoints = [10, 6, 3.6, 2.16, 1.51, 1.06, 0.74, 0.52];
    const reducedFieldPoints = [6, 3.6, 2.16, 1.51, 1.06, 0.74, 0.52];
    return (reducedField ? reducedFieldPoints : fullFieldPoints)[placement - 1] ?? 0;
  }

  if (reducedField) {
    if (placement === 1) return 6;
    if (placement === 2) return 3.6;
    if (placement <= 4) return 2.16;
    if (placement <= 8) return 1.51;
    return 0;
  }

  if (placement === 1) return 10;
  if (placement === 2) return 6;
  if (placement <= 4) return 3.6;
  if (placement <= 8) return 2.16;
  if (placement <= 16) return 1.51;
  if (placement <= 32) return 1.06;
  if (placement <= 64) return 0.74;
  return 0.52;
}

export function calculateRankingPoints(results: RankingResult[]) {
  return Number(
    results
      .reduce((total, result) => total + getPlacementPoints(result), 0)
      .toFixed(2),
  );
}
