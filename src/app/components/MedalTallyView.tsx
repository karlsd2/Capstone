import { useState, type FormEvent, type ReactNode } from "react";
import { Paginated } from "./Paginated";
import { defaultMedalWeights, summarizeResults, type MedalWeights, type ResultBook } from "../lib/competitionResults";
import type { Tournament } from "./TournamentDialog";

const medalTypes = ["gold", "silver", "bronze"] as const;
const input = "mt-1 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-zinc-800";
const button = "rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-gray-50";

export function MedalTallyView({ books, tournaments, weights, initialTournament, onWeights, onResults, onRankings, onPublish }: {
  books: Record<string, ResultBook>;
  tournaments: Tournament[];
  weights: MedalWeights;
  initialTournament: string;
  onWeights: (weights: MedalWeights) => void;
  onResults: (id: string) => void;
  onRankings: () => void;
  onPublish?: (snapshot: { tournamentId: string; teams: ReturnType<typeof summarizeResults>["teams"]; belts: ReturnType<typeof summarizeResults>["belts"]; headToHead: ReturnType<typeof summarizeResults>["headToHead"]; weights: MedalWeights; publishedAt: string }) => void;
}) {
  const choices = new Map(tournaments.map((item) => [item.id, item.name]));
  for (const [id, book] of Object.entries(books)) {
    if (!choices.has(id)) choices.set(id, book.tournament);
  }
  const [id, setId] = useState(() => choices.has(initialTournament)
    ? initialTournament : Object.keys(books)[0] ?? choices.keys().next().value ?? "");
  const [tab, setTab] = useState<"teams" | "belts" | "bouts">("teams");
  const [message, setMessage] = useState("");
  const activeBooks = id ? (books[id] ? [books[id]] : []) : Object.values(books);
  const { teams, belts, headToHead } = summarizeResults(activeBooks, weights);
  const total = teams.reduce((sum, team) => sum + team.total, 0);
  const boutRows = [...headToHead].sort((a, b) => a.first.localeCompare(b.first) || a.second.localeCompare(b.second));

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-zinc-900">Medal Tally</h1>
        <p className="mt-1 text-sm text-zinc-600">Medals and bout records update when an Official saves or corrects a result.</p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 w-full max-w-md sm:flex-[1_0_16rem] text-sm font-semibold text-zinc-700">Tournament
          <select className={input} value={id} onChange={(event) => setId(event.target.value)}>
            <option value="">All tournaments</option>
            {[...choices].map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <button type="button" className={button} onClick={() => onResults(id)}>Competition Results</button>
        <button type="button" className={button} onClick={onRankings}>Review rankings</button>
        {onPublish && <button type="button" className="rounded-lg role-primary-bg px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          disabled={!teams.length} onClick={() => {
            onPublish({ tournamentId: id || "all", teams, belts, headToHead, weights, publishedAt: new Date().toISOString() });
            setMessage("Medal tally published for public standings.");
          }}>Publish medal tally</button>}
      </div>

      <section key={id} className="rounded-xl border border-gray-200 bg-white">
        <div className="space-y-3 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-zinc-900">{choices.get(id) ?? "All tournaments"}</h2>
            <p className="text-sm text-zinc-600">{total} {total === 1 ? "medal" : "medals"} awarded</p>
          </div>
          <div role="group" className="flex flex-wrap gap-2" aria-label="Tally view">
            {([["teams", "Team medals"], ["belts", "Medals by belt"], ["bouts", "Head-to-head"]] as const).map(([key, label]) => (
              <button type="button" key={key} aria-pressed={tab === key} onClick={() => setTab(key)}
                className={`${button} ${tab === key ? "role-primary-soft role-primary-text" : ""}`}>{label}</button>
            ))}
          </div>
          {tab === "teams" && <p className="text-sm text-zinc-600">
            Points per medal: gold {weights.gold}, silver {weights.silver}, bronze {weights.bronze}. Ties go to more golds, then silvers, then bronzes, then alphabetical team name.
          </p>}
          {tab === "bouts" && <p className="text-sm text-zinc-600">Win rate is wins divided by bouts between the two teams in the selected scope.</p>}
        </div>

        {tab === "teams" && <TallyTable headings={["Rank", "Team", "Gold", "Silver", "Bronze", "Total", "Points"]}
          empty="No medals awarded for this selection yet."
          rows={teams.filter((row) => row.total > 0).map((row, index) => ({
            key: row.team, values: [index + 1, row.team, row.gold, row.silver, row.bronze, row.total, row.points.toFixed(2)],
          }))} />}
        {tab === "belts" && <TallyTable headings={["Belt at competition", "Gold", "Silver", "Bronze", "Total"]}
          empty="No medals to tally by belt yet."
          rows={[...belts].sort((a, b) => a.belt.localeCompare(b.belt)).map((row) => ({
            key: row.belt, values: [row.belt || "Unspecified", row.gold, row.silver, row.bronze, row.gold + row.silver + row.bronze],
          }))} />}
        {tab === "bouts" && <TallyTable headings={["Team", "Opponent", "Bouts", "Team win rate", "Opponent win rate"]}
          empty="No results between different teams for this selection yet."
          rows={boutRows.map((row) => {
            const bouts = row.firstWins + row.secondWins;
            return { key: JSON.stringify([row.first, row.second]), values: [
              row.first, row.second, bouts,
              `${(100 * row.firstWins / bouts).toFixed(2)}% (${row.firstWins} wins)`,
              `${(100 * row.secondWins / bouts).toFixed(2)}% (${row.secondWins} wins)`,
            ] };
          })} />}
      </section>
      <details className="rounded-xl border border-gray-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold text-zinc-900">Edit medal weights</summary>
        <WeightForm weights={weights} onSave={(next) => {
          onWeights(next);
          setMessage("Medal weights saved. Publish updated rankings when ready.");
        }} />
      </details>
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
    </div>
  );
}

function WeightForm({ weights, onSave }: { weights: MedalWeights; onSave: (weights: MedalWeights) => void }) {
  const [values, setValues] = useState(() => ({ gold: String(weights.gold), silver: String(weights.silver), bronze: String(weights.bronze) }));
  const [error, setError] = useState("");
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      onSave({ gold: Number(values.gold), silver: Number(values.silver), bronze: Number(values.bronze) });
      setError("");
    } catch {
      setError("Could not save medal weights in this browser.");
    }
  }
  return (
    <form className="mt-4 space-y-3" onSubmit={save}>
      <p className="text-sm text-zinc-600">Weights apply to every tournament and to the rankings preview. Published rankings update when you publish again.</p>
      <div className="grid max-w-lg grid-cols-3 gap-3">
        {medalTypes.map((medal) => <label key={medal} className="text-sm font-medium capitalize text-zinc-700">{medal}
          <input className={input} required type="number" min="0" step="0.01" value={values[medal]}
            onChange={(event) => setValues({ ...values, [medal]: event.target.value })} />
        </label>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded-lg role-primary-bg px-4 py-2 text-sm font-medium text-white">Save weights</button>
        <button type="button" className={button} onClick={() => setValues({
          gold: String(defaultMedalWeights.gold), silver: String(defaultMedalWeights.silver), bronze: String(defaultMedalWeights.bronze),
        })}>Use default weights</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}

function TallyTable({ headings, rows, empty }: {
  headings: string[];
  rows: { key: string; values: ReactNode[] }[];
  empty: string;
}) {
  return (
    <Paginated count={rows.length} filters={[headings]}>{(start, end) => (
      <div className="overflow-x-auto">
        <table className="competition-activity-table w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs text-zinc-600"><tr>{headings.map((heading) =>
            <th scope="col" key={heading} className="px-4 py-3">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100 text-zinc-800">
            {rows.slice(start, end).map((row) => <tr key={row.key}>{row.values.map((value, index) =>
              <td key={headings[index]} data-label={headings[index]} className="px-4 py-3 tabular-nums">{value}</td>)}</tr>)}
            {!rows.length && <tr><td colSpan={headings.length} className="px-4 py-5 text-zinc-500">{empty}</td></tr>}
          </tbody>
        </table>
      </div>
    )}</Paginated>
  );
}
