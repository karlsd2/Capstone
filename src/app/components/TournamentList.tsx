import { useTournamentCatalog } from "../lib/tournamentCatalog";
import { Paginated } from "./Paginated";
import { tournamentDates } from "./TournamentDialog";
import { Calendar, MapPin, Users, Trophy } from "lucide-react";

interface TournamentListProps {
  registrations: any[];
}

export function TournamentList({
  registrations,
}: TournamentListProps) {
  const { tournaments } = useTournamentCatalog();
  const isRegistered = (tournamentId: string) => {
    return registrations.some(
      (r) => r.tournament === tournamentId,
    );
  };

  return (
    <Paginated count={tournaments.length}>{(start, end) => (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {tournaments.slice(start, end).map((tournament) => (
          <div
            key={tournament.id}
            className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 hover:border-zinc-700 transition-colors"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <h3 className="text-xl text-white mb-2">
                  {tournament.name}
                </h3>
                <div className="flex items-center gap-2 text-gray-400 text-sm mb-2">
                  <Calendar className="w-4 h-4" />
                  {tournamentDates(tournament)}
                </div>
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <MapPin className="w-4 h-4" />
                  {tournament.venue}
                </div>
              </div>
              <div
                className={`px-3 py-1 rounded-full text-xs ${
                  tournament.status === "Registration Open"
                    ? "bg-green-600/20 text-green-400"
                    : "bg-gray-600/20 text-gray-400"
                }`}
              >
                {tournament.status}
              </div>
            </div>

            <div className="flex items-center gap-2 text-gray-400 text-sm mb-4">
              <Users className="w-4 h-4" />
              {tournament.athletes} participants
            </div>

            <div className="mb-4">
              <p className="text-gray-400 text-sm mb-2">
                Categories:
              </p>
              <div className="flex flex-wrap gap-2">
                {[...new Set(tournament.divisions.map(item => item.event))].map((category) => (
                  <span
                    key={category}
                    className="px-3 py-1 bg-zinc-800 text-gray-300 rounded-full text-xs"
                  >
                    {category}
                  </span>
                ))}
              </div>
            </div>

            {isRegistered(tournament.id) && (
              <div className="flex items-center gap-2 p-3 bg-green-600/10 border border-green-600/30 rounded-lg">
                <Trophy className="w-4 h-4 text-green-400" />
                <span className="text-green-400 text-sm">
                  Registered
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    )}</Paginated>
  );
}
