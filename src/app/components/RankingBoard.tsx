import { useState } from "react";
import { Paginated } from "./Paginated";
import { athleteStandings, disciplines, readPublishedRankings, type RankingSnapshot } from "../lib/publishedRankings";
import type { RankingDiscipline } from "../lib/ranking";

const input = "mt-1 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal";

export function PublishedRankings({ team }: { team?: string }) {
  const [snapshot] = useState(readPublishedRankings);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-zinc-900">{team ? "My team rankings" : "Published Rankings"}</h1>
      {snapshot ? <RankingBoard snapshot={snapshot} team={team} topTen={!team} />
        : <p className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-zinc-600">No rankings have been published yet.</p>}
    </div>
  );
}

export function RankingBoard({ snapshot, team, topTen = false }: {
  snapshot: RankingSnapshot;
  team?: string;
  topTen?: boolean;
}) {
  const [view, setView] = useState<"athletes" | "teams">("athletes");
  const [chosenDiscipline, setDiscipline] = useState<RankingDiscipline>();
  const [chosenDivision, setDivision] = useState("");
  const [search, setSearch] = useState("");
  const ranked = athleteStandings(snapshot).filter((row) =>
    (!topTen || row.rank <= 10) && (!team || row.team === team));
  const discipline = chosenDiscipline ?? disciplines.find((item) => ranked.some((row) => row.discipline === item)) ?? "Kyorugi";
  const divisions = [...new Set(ranked.filter((row) => row.discipline === discipline).map((row) => row.division))].sort();
  const division = divisions.includes(chosenDivision) ? chosenDivision : divisions[0] ?? "";
  const matches = (name: string) => name.toLowerCase().includes(search.trim().toLowerCase());
  const athletes = ranked.filter((row) => row.discipline === discipline && row.division === division &&
    (matches(row.name) || matches(row.team)));
  const teams = snapshot.teams.filter((row) => matches(row.team) && (!team || row.team === team));
  const headings = view === "athletes" ? ["Rank", "Athlete", "Points"] : ["Rank", "Team", "Gold", "Silver", "Bronze", "Points"];
  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ranking type">
        {(["athletes", "teams"] as const).map((tab) => (
          <button key={tab} type="button" aria-pressed={view === tab} onClick={() => { setView(tab); setSearch(""); }}
            className={`rounded-lg border px-4 py-2 text-sm font-medium ${view === tab ? "role-primary-soft role-primary-text border-current" : "border-gray-200 text-zinc-700"}`}>
            {tab === "athletes" ? "Athletes" : "Teams"}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {view === "athletes" && <>
          <label className="text-sm font-medium">Discipline
            <select className={input} value={discipline} onChange={(event) => {
              setDiscipline(disciplines.find((item) => item === event.target.value));
              setDivision("");
            }}>{disciplines.map((item) => <option key={item}>{item}</option>)}</select>
          </label>
          <label className="text-sm font-medium">Division
            <select className={input} value={division} disabled={!divisions.length} onChange={(event) => setDivision(event.target.value)}>
              {!divisions.length && <option value="">No ranked divisions</option>}
              {divisions.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </>}
        <label className="text-sm font-medium">Search
          <input className={input} type="search" value={search} onChange={(event) => setSearch(event.target.value)}
            placeholder={view === "athletes" ? "Athlete or team" : "Team name"} />
        </label>
      </div>
      <p className="text-sm text-zinc-600">{view === "athletes"
        ? topTen ? "Top 10 athletes per division. Points reflect placements and the time since each competition." : "Points reflect placements and the time since each competition."
        : `Medal weights: gold ${snapshot.weights.gold}, silver ${snapshot.weights.silver}, bronze ${snapshot.weights.bronze}.`}</p>
      <Paginated count={view === "athletes" ? athletes.length : teams.length} filters={[view, search, discipline, division, team]}>{(start, end) => (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className={view === "teams" ? "competition-activity-table w-full text-left text-sm" : "w-full text-left text-sm"}>
            <thead className="bg-gray-50 text-xs text-zinc-600"><tr>{headings.map((heading) =>
              <th key={heading} scope="col" className="px-3 py-3">{heading}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-100">
              {view === "athletes" ? athletes.slice(start, end).map((row) => <tr key={row.rank}>
                <td className="px-3 py-3">{row.rank}</td>
                <td className="px-3 py-3 font-medium">{row.name}<span className="block text-xs font-normal text-zinc-500">{row.team}</span></td>
                <td className="px-3 py-3 tabular-nums">{row.points.toFixed(2)}</td>
              </tr>) : teams.slice(start, end).map((row) => <tr key={row.rank}>
                {[row.rank, row.team, row.gold, row.silver, row.bronze, row.points].map((value, index) =>
                  <td key={index} data-label={headings[index]} className="px-3 py-3">{value}</td>)}
              </tr>)}
              {!(view === "athletes" ? athletes.length : teams.length) && <tr><td colSpan={headings.length} className="px-3 py-6 text-zinc-500">
                {search.trim() ? "No rankings match your search." : "No standings for this selection."}
              </td></tr>}
            </tbody>
          </table>
        </div>
      )}</Paginated>
    </section>
  );
}
