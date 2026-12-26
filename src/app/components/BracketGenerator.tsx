import { useState, type FormEvent } from "react";
import { Paginated } from "./Paginated";
import {
  buildBracket, getBracketSize, getRoundLabel, placeWinner, seedParticipants,
  type DivisionDrawSettings, type TournamentDrawSettings,
} from "../lib/competitionDraw";
import { getPlacements, type ResultBook } from "../lib/competitionResults";
import { defaultSettings, sourceActivities } from "../lib/matchSchedule";
import { divisionLabel, type Registration } from "../lib/registrations";
import type { Tournament } from "./TournamentDialog";

const input = "mt-1 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-zinc-800";
const primary = "rounded-lg role-primary-bg role-primary-bg-hover px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-gray-50 disabled:opacity-50";

export function BracketGenerator({ registrations, tournaments, books, drawSettings, tournamentId, onSave, onSchedule, onResults, onRegistrations }: {
  registrations: Registration[];
  tournamentId: string;
  onRegistrations: () => void;
  tournaments: Tournament[];
  books: Record<string, ResultBook>;
  drawSettings: Record<string, TournamentDrawSettings>;
  onSave: (tournamentId: string, division: string, settings: DivisionDrawSettings) => void;
  onSchedule: (tournamentId: string) => void;
  onResults: (tournamentId: string, event: "Kyorugi" | "Poomsae") => void;
}) {
  const [selectedDivision, setDivision] = useState("");
  const book = books[tournamentId];
  const tournament = tournaments.find((item) => item.id === tournamentId);
  const current = registrations.filter((entry) => entry.tournament === (tournament?.registrationName ?? tournament?.name));
  const roster = book?.athletes ?? current.filter(entry => entry.status === "approved");
  const divisions = [...new Set(roster.map(divisionLabel))];
  const division = (divisions.includes(selectedDivision) && selectedDivision) || (divisions.length === 1 ? divisions[0] : "");
  const settings = (book ? book.drawSettings : drawSettings[tournamentId]) ?? {};
  const divisionEntries = roster.filter((entry) => divisionLabel(entry) === division);
  const excluded = current.filter((entry) => divisionLabel(entry) === division && entry.status !== "approved").length;

  return (
    <div className="print-draw space-y-5">
      <h2 className="hidden text-lg font-bold print:block">{tournament?.name ?? book?.tournament} · {division}</h2>
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 print:hidden">
        {divisions.length ? (
          <label className="block min-w-0 max-w-full flex-[1_1_20rem] text-sm font-semibold text-zinc-700">Competition division
            <select className={input} value={division} onChange={(event) => setDivision(event.target.value)}>
              {divisions.length > 1 && <option value="">Select division</option>}
              {divisions.map(label => {
                const count = roster.filter(entry => divisionLabel(entry) === label && entry.status === "approved").length;
                return <option value={label} key={label}>{label} · {count} registered{book ? " · Locked" : settings[label] ? " · Saved" : ""}</option>;
              })}
            </select>
          </label>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-zinc-600">This tournament has no registrations to draw from yet.</p>
            <button className={secondary} onClick={onRegistrations}>Open Registrations</button>
          </div>
        )}
        {divisions.length > 0 && !book && <button type="button" className={secondary} onClick={onRegistrations}>
          Manage registrations
        </button>}
        {!division && divisions.length > 1 && <p className="w-full text-sm text-zinc-600">Select a division to review the entries and save its draw. The schedule covers all eligible divisions.</p>}
      </div>
      {divisionEntries.length > 0 && (
        <DivisionDraw key={JSON.stringify([tournamentId, division, divisionEntries.map(entry => entry.id)])} division={division} entries={divisionEntries}
          roster={roster} excluded={excluded} book={book} settings={settings}
          canSchedule={Boolean(tournament)}
          onSave={(next) => onSave(tournamentId, division, next)} onSchedule={() => onSchedule(tournamentId)}
          onResults={(event) => onResults(tournamentId, event)} />
      )}
    </div>
  );
}

function DivisionDraw({ division, entries, roster, excluded, book, settings, canSchedule, onSave, onSchedule, onResults }: {
  division: string;
  entries: Registration[];
  roster: Registration[];
  excluded: number;
  book?: ResultBook;
  settings: TournamentDrawSettings;
  canSchedule: boolean;
  onSave: (settings: DivisionDrawSettings) => void;
  onSchedule: () => void;
  onResults: (event: "Kyorugi" | "Poomsae") => void;
}) {
  const [seedOrder, setSeedOrder] = useState(settings[division]?.seedOrder ?? []);
  const [formText, setFormText] = useState(settings[division]?.forms?.join("\n") ?? "");
  const [preview, setPreview] = useState(Boolean(book || settings[division]));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isPoomsae = division.startsWith("Poomsae");
  const entrants = seedParticipants(entries, isPoomsae ? undefined : seedOrder);
  const forms = formText.split("\n").map((form) => form.trim()).filter(Boolean);
  const size = getBracketSize(entrants.length);
  const rounds = size ? Math.log2(size) : 0;
  const bouts = Math.max(0, entrants.length - 1);
  const enoughEntries = entrants.length >= (isPoomsae ? 1 : 2);
  const generated = preview && enoughEntries;
  const competition = isPoomsae ? "Poomsae" : "Kyorugi";
  const activities = (book?.activities ?? sourceActivities(roster, defaultSettings, settings))
    .filter((row) => row.division === division);

  function editDraw() {
    setPreview(false);
    setNotice("");
    setError("");
  }

  function moveSeed(index: number, target: number) {
    const next = entrants.map(({ id }) => id);
    [next[index], next[target]] = [next[target], next[index]];
    setSeedOrder(next);
    editDraw();
  }

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enoughEntries || book) return;
    setError("");
    try {
      onSave(isPoomsae ? { forms } : { seedOrder: entrants.map(({ id }) => id) });
      setPreview(true);
      setNotice(isPoomsae ? "Performance order saved." : "Bracket saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save the draw.");
    }
  }

  let matches = generated && !isPoomsae ? buildBracket(entrants) : [];
  const activitiesByMatch = new Map(activities.map((activity) => [activity.bracketMatchId, activity]));
  if (book && !isPoomsae) {
    for (const activity of activities) {
      const outcome = book.outcomes[activity.id];
      if (outcome?.event !== "Kyorugi") continue;
      const match = matches.find((item) => item.id === activity.bracketMatchId);
      const winner = [match?.participant1, match?.participant2].find((entry) => entry?.id === outcome.winnerId);
      if (!match || !winner) continue;
      matches = matches.map((item) => item.id === match.id
        ? { ...item, winner, score1: outcome.scores[0], score2: outcome.scores[1] } : item);
      matches = placeWinner(match, winner, matches);
    }
  }
  const champion = matches.find((match) => match.round === rounds)?.winner;
  const placements = isPoomsae && book ? getPlacements(book).filter((row) => row.division === division) : [];

  return (
    <>
      <form onSubmit={generate} className="print:hidden space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <div>
          <h2 className="font-semibold text-zinc-900">{isPoomsae ? "Poomsae performance order" : "Kyorugi single-elimination draw"}</h2>
          <p className="mt-1 text-sm text-zinc-500">
            {entrants.length} registered {entrants.length === 1 ? "entry" : "entries"}
            {excluded > 0 && ` · ${excluded} excluded`}
            {!isPoomsae && enoughEntries && ` · ${size} slots · ${size - entrants.length} byes · ${rounds} rounds · ${bouts} bouts`}
          </p>
        </div>
        {!enoughEntries && <p className="text-sm text-zinc-600">
          {isPoomsae ? "At least one registered entry is needed." : "At least two registered entries are needed."}
        </p>}
        {book && <p className="text-sm text-zinc-500">This draw uses the roster and settings linked to recorded results.</p>}
        {isPoomsae ? (
          <label className="block text-sm font-medium text-zinc-700">
            Required forms from the tournament guidelines
            <textarea className={input} rows={3} value={formText} readOnly={Boolean(book)}
              onChange={(event) => { setFormText(event.target.value); editDraw(); }}
              aria-describedby="draw-forms-help" />
            <span id="draw-forms-help" className="mt-1 block text-xs font-normal text-zinc-500">
              Enter one form per line in performance order. Each entry completes the listed forms in its scheduled block.
            </span>
          </label>
        ) : entrants.length > 0 && (
          <details className="rounded-lg border border-gray-200 px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-zinc-800">
              {book ? "View athlete seed order" : "Review or change athlete seed order"}
            </summary>
            <p className="mt-2 text-sm text-zinc-600">Seeds determine each athlete's starting position. Seeds 1 and 2 start on opposite sides of a draw with more than two athletes. The initial order follows registration order.</p>
            <Paginated count={entrants.length} filters={[division]}>{(start, end) => (
            <ol className="mt-2 divide-y divide-gray-100">
              {entrants.slice(start, end).map((entrant, offset) => {
                const index = start + offset;
                return (
                <li key={entrant.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
                  <span className="w-6 shrink-0 tabular-nums text-zinc-500">{entrant.seed}</span>
                  <span className="min-w-0 flex-1 font-medium text-zinc-800">
                    {entrant.name} <span className="font-normal text-zinc-500">· {entrant.team}</span>
                  </span>
                  {!book && <div className="flex gap-1">
                    <button type="button" className={secondary} disabled={index === 0}
                      aria-label={`Move ${entrant.name} up`} onClick={() => moveSeed(index, index - 1)}>↑</button>
                    <button type="button" className={secondary} disabled={index === entrants.length - 1}
                      aria-label={`Move ${entrant.name} down`} onClick={() => moveSeed(index, index + 1)}>↓</button>
                  </div>}
                </li>
                );
              })}
            </ol>
            )}</Paginated>
          </details>
        )}
        <div className="flex flex-wrap gap-2">
          {!book && !generated && <button className={primary} disabled={!enoughEntries}>
            {isPoomsae ? "Save performance order" : "Save bracket"}
          </button>}
          {generated && canSchedule && <button type="button" className={primary} onClick={onSchedule}>View match schedule</button>}
          {generated && <button type="button" className={secondary} onClick={() => onResults(competition)}>Open Competition Results</button>}
          {generated && <button type="button" className={secondary} onClick={() => window.print()}>Print draw</button>}
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      </form>

      {generated && isPoomsae && (
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <h3 className="px-5 pt-4 font-semibold text-zinc-900">Score-based performance order</h3>
          <p className="px-5 py-2 text-sm text-zinc-500">
            {entrants.length} registered {entrants.length === 1 ? "entry" : "entries"}
            {forms.length > 0 && ` · ${forms.length} ${forms.length === 1 ? "form" : "forms"} per entry`}
          </p>
          {forms.length > 0 && <ol className="list-decimal space-y-1 px-10 pb-4 text-sm text-zinc-700">
            {forms.map((form, index) => <li key={index}>{form}</li>)}
          </ol>}
          <Paginated count={entrants.length} filters={[division]}>{(start, end) => (
            <div className="overflow-x-auto">
              <table className="competition-activity-table w-full min-w-[520px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-zinc-500"><tr>
                  {["Order", "Competitor", "Team", "Official score", "Place"].map((heading) =>
                    <th key={heading} scope="col" className="px-5 py-3">{heading}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {entrants.slice(start, end).map((entrant, index) => {
                    const activity = activities.find((row) => row.entrants.some((slot) =>
                      "athleteId" in slot && slot.athleteId === entrant.id));
                    const score = activity && book?.outcomes[activity.id];
                    return <tr key={entrant.id}>
                      <td data-label="Order" className="px-5 py-3">{start + index + 1}</td><td data-label="Competitor" className="px-5 py-3">{entrant.name}</td>
                      <td data-label="Team" className="px-5 py-3">{entrant.team}</td>
                      <td data-label="Official score" className="px-5 py-3">{score?.event === "Poomsae" ? score.score.toFixed(2) : "Pending"}</td>
                      <td data-label="Place" className="px-5 py-3">{placements.find((row) => row.athlete.id === entrant.id)?.place ?? "Pending"}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          )}</Paginated>
        </section>
      )}
      {generated && !isPoomsae && (
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h3 className="font-semibold text-zinc-900">{division} bracket</h3>
          {champion && <p className="mt-1 text-sm font-medium text-emerald-700">Champion · {champion.name} · {champion.team}</p>}
          <div className="mt-4 overflow-x-auto">
            <div className="grid gap-5 pb-2 md:flex md:min-w-max print:grid print:min-w-0 print:grid-cols-2">
              {Array.from({ length: rounds }, (_, index) => index + 1).map((round) => (
                <section key={round} className="flex flex-col md:w-64 print:w-auto">
                  <h4 className="mb-2 text-sm font-semibold text-zinc-800">{getRoundLabel(round, rounds, size)}</h4>
                  <div className="flex flex-1 flex-col justify-around gap-3">
                    {matches.filter((match) => match.round === round).map((match) => (
                      <div key={match.id} className="break-inside-avoid overflow-hidden rounded-lg border border-gray-200">
                        <div className="bg-gray-50 px-3 py-2 text-xs font-semibold text-zinc-600">
                          {match.isBye ? "Bye · automatic advancement" : activitiesByMatch.get(match.id)?.id}
                        </div>
                        {[match.participant1, match.participant2].map((entrant, index) => (
                          <div key={index} className={`flex justify-between gap-2 border-t border-gray-100 px-3 py-2 text-sm ${
                            entrant && entrant.id === match.winner?.id ? "bg-emerald-50 font-semibold text-emerald-800" : "text-zinc-700"
                          }`}>
                            <span>{entrant ? `(${entrant.seed}) ${entrant.name}` : match.isBye ? "Bye" : "Awaiting winner"}</span>
                            <span>{index === 0 ? match.score1 : match.score2}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
