import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { Tournament } from "../components/TournamentDialog";
import { seasonTournaments } from "./sampleSeason";

import { tournamentsStorageKey } from "./tournamentTiming";
export { tournamentsStorageKey };

export function readTournaments(): Tournament[] {
  try {
    const stored = JSON.parse(localStorage.getItem(tournamentsStorageKey) ?? "null");
    return Array.isArray(stored) ? stored : seasonTournaments;
  } catch {
    return seasonTournaments;
  }
}

export const TournamentCatalog = createContext<{
  tournaments: Tournament[];
  setTournaments: Dispatch<SetStateAction<Tournament[]>>;
}>({ tournaments: seasonTournaments, setTournaments: () => {} });

export function useTournamentCatalog() {
  return useContext(TournamentCatalog);
}
