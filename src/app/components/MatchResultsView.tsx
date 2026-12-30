import type { TournamentDrawSettings } from "../lib/competitionDraw";
import { Paginated } from "./Paginated";
import { useState, type FormEvent } from "react";
import { createResultBook, getActivityEntrants, getPlacements, matchMethods, resultsKey, updateOutcome, type Outcome, type ResultBook } from "../lib/competitionResults";
import { formatTime, readScheduleData, type ScheduleDraft, type ScheduledActivity } from "../lib/matchSchedule";
import type { Registration } from "../lib/registrations";
import type { Tournament } from "./TournamentDialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { publishResults, readPublishedResults, resultPublication } from "../lib/publishedResults";

const input = "mt-1 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-zinc-800";
const primary = "rounded-lg role-primary-bg role-primary-bg-hover px-4 py-2 text-sm font-semibold text-white";
const secondary = "rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-gray-50 disabled:opacity-50";

export function MatchResultsView({ tournaments, registrations, books, official, onSave, drawSettings, tournamentId: id, initialEvent, onSchedule, draft: existingDraft, onPublished }: {
  draft?: ScheduleDraft;
  tournaments: Tournament[];
  registrations: Registration[];
  books: Record<string, ResultBook>;
  drawSettings: Record<string, TournamentDrawSettings>;
  tournamentId: string;
  onSchedule: () => void;
  initialEvent?: "Kyorugi" | "Poomsae";
  official: string;
  onSave: (id: string, book: ResultBook, prior?: ResultBook) => void;
  onPublished?: (tournamentId: string, publication: ReturnType<typeof resultPublication>) => void;
}) {
  const tournament = tournaments.find((item) => item.id === id);
  const saved = books[id];
  const snapshot = saved && existingDraft && saved.source === existingDraft.source
    ? { ...saved, activities: saved.activities.map((row) => {
      const assignment = existingDraft.activities.find((item) => item.id === row.id);
      return assignment ? { ...row, date: assignment.date, start: assignment.start, area: assignment.area } : row;
    }) } : saved;
  const book = snapshot ?? (tournament && createResultBook(tournament,
    registrations.filter((entry) => entry.tournament === (tournament.registrationName ?? tournament.name)), existingDraft, drawSettings[id]));

  return book ? (
    <TournamentResults key={id} tournamentId={id} book={book} official={official}
      canPublish={() => JSON.stringify(readScheduleData<ResultBook>(resultsKey)[id]) === JSON.stringify(saved)}
      initialEvent={initialEvent} onSave={(next) => onSave(id, next, saved)} onPublished={onPublished} />
  ) : (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-5">
      <p className="text-sm text-zinc-600">Generate a current match schedule for this tournament before recording results.</p>
      <button className={secondary} onClick={onSchedule}>Open Match Schedule</button>
    </div>
  );
}

function TournamentResults({ book, official, onSave, initialEvent, tournamentId, canPublish, onPublished }: {
  book: ResultBook;
  tournamentId: string;
  initialEvent?: "Kyorugi" | "Poomsae";
  official: string;
  onSave: (book: ResultBook) => void;
  canPublish: () => boolean;
  onPublished?: (tournamentId: string, publication: ReturnType<typeof resultPublication>) => void;
}) {
  const [event, setEvent] = useState(initialEvent ?? (book.activities.some((row) => row.event === "Kyorugi") ? "Kyorugi" : "Poomsae"));
  const [editing, setEditing] = useState<ScheduledActivity | null>(null);
  const [filter, setFilter] = useState("All activities");
  const [notice, setNotice] = useState("");
  const publication = readPublishedResults()[tournamentId];
  const [publicationError, setPublicationError] = useState("");
  const snapshot = resultPublication(book);
  const publicationCurrent = Boolean(publication && JSON.stringify(snapshot) === JSON.stringify({
    tournament: publication.tournament, outcomes: publication.outcomes, placements: publication.placements,
  }));
  const rows = book.activities.filter((row) => row.event === event)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.area - b.area);
  const activityRows = rows.map((row) => {
    const entrants = getActivityEntrants(book, row);
    const result = book.outcomes[row.id];
    const status = result ? "Recorded" : entrants.every(Boolean) ? "Ready to record" : "Waiting for prior bouts";
    return { row, entrants, result, status };
  });
  const readyCount = activityRows.filter((row) => row.status === "Ready to record").length;
  const recordedCount = activityRows.filter((row) => row.status === "Recorded").length;
  const nextReady = activityRows.find((item) => item.status === "Ready to record");
  const visibleRows = activityRows.filter((row) => filter === "All activities" || row.status === filter);
  const placements = getPlacements(book).filter((row) => (event === "Kyorugi") === row.division.startsWith("Kyorugi"))
    .sort((a, b) => a.division.localeCompare(b.division) || a.place - b.place);

  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <div>
          <h2 className="font-semibold text-zinc-900">Publish tournament results</h2>
          <p className="mt-1 text-sm text-zinc-600">{publicationCurrent ? "Coaches can view the latest recorded results for their teams." :
            publication ? "Recorded results have changed since the last publication." : "Publish scores and confirmed placements for all events to coach workspaces."}</p>
        </div>
        <button type="button" className={secondary} disabled={publicationCurrent || (!publication && !snapshot.outcomes.length)} onClick={() => {
          if (!canPublish()) {
            setPublicationError("Results changed in another tab. Refresh before publishing.");
            return;
          }
          try {
            publishResults(tournamentId, snapshot);
            onPublished?.(tournamentId, snapshot);
            setPublicationError("");
            setNotice("Recorded results published for all events.");
          } catch {
            setPublicationError("Could not save the results publication in this browser.");
          }
        }}>{publication ? "Publish updated results" : "Publish recorded results"}</button>
        {publicationError && <p role="alert" className="w-full text-sm text-red-700">{publicationError}</p>}
      </section>
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <label className="block min-w-0 max-w-full text-sm font-medium text-zinc-700">
          Event
          <select className={input} value={event} onChange={(change) => {
            setEvent(change.target.value === "Poomsae" ? "Poomsae" : "Kyorugi");
            setFilter("All activities");
          }}>
            {(["Kyorugi", "Poomsae"] as const).map(name => {
              const count = book.activities.filter(row => row.event === name).length;
              return <option key={name} value={name} disabled={!count}>{name} ({count})</option>;
            })}
          </select>
        </label>
        <label className="block min-w-0 max-w-full text-sm font-medium text-zinc-700">Status
          <select className={input} value={filter} onChange={(change) => setFilter(change.target.value)}>
            {["All activities", "Ready to record", "Waiting for prior bouts", "Recorded"].map((label) =>
              <option key={label}>{label}</option>)}
          </select>
        </label>
        <p className="pb-2 text-sm text-zinc-600">{readyCount} ready to record, {recordedCount} of {rows.length} recorded</p>
        {nextReady && (filter === "All activities" || filter === "Ready to record") && <button type="button" className={primary}
          onClick={() => { setNotice(""); setEditing(nextReady.row); }}>
          Record next result ({nextReady.row.id})
        </button>}
        {notice && <p role="status" className="pb-2 text-sm text-emerald-700">{notice}</p>}
      </div>
      <Paginated count={visibleRows.length} filters={[event, filter]}>{(start, end) => (
        <section className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="competition-activity-table w-full min-w-[700px] text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase text-zinc-500">
              <tr>{["Activity", "Competitors", "Result", "Actions"].map((label) =>
                <th scope="col" className="px-5 py-3" key={label}>{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visibleRows.slice(start, end).map(({ row, entrants, result, status }) => {
                const ready = status === "Ready to record";
                const winner = result?.event === "Kyorugi" && entrants.find((athlete) => athlete?.id === result.winnerId);
                return (
                  <tr key={row.id}>
                    <td data-label="Activity" className="px-5 py-3"><p className="font-medium">{row.id} · {row.round}</p>
                      <p>{row.division}</p><p className="text-xs text-zinc-500">{row.date} · {formatTime(row.start)} · Mat {row.area}</p></td>
                    <td data-label="Competitors" className="px-5 py-3">{entrants.map((athlete, index) => {
                      const slot = row.entrants[index];
                      return athlete?.athleteName ?? ("winnerOf" in slot ? `Winner of ${slot.winnerOf}` : "Awaiting entrant");
                    }).join(" vs ")}</td>
                    <td data-label="Result" className="px-5 py-3">
                      {result ? <>
                        <p className="font-medium">{result.event === "Kyorugi"
                          ? `${winner ? winner.athleteName : "Winner"} · ${result.scores.join("–")} · ${result.method}`
                          : result.score.toFixed(2)}</p>
                        <p className="text-xs text-zinc-500">Recorded by {result.recordedBy}</p>
                      </> : <span className={ready ? "font-medium text-blue-800" : "text-zinc-500"}>{status}</span>}
                    </td>
                    <td data-label="" className="px-5 py-3"><button className={ready ? primary : secondary} disabled={!ready && !result}
                      aria-label={`${result ? "Edit" : "Record"} result for ${row.id}`}
                      onClick={() => { setNotice(""); setEditing(row); }}>{result ? "Edit result" : "Record result"}</button></td>
                  </tr>
                );
              })}
              {!visibleRows.length && <tr><td colSpan={4} className="px-5 py-6 text-zinc-500">
                {rows.length ? "No activities match this status." : "No scheduled activities for this event."}
                {filter !== "All activities" && <button className="ml-2 font-semibold text-blue-700" onClick={() => setFilter("All activities")}>Show all activities</button>}
              </td></tr>}
            </tbody>
          </table>
        </section>
      )}</Paginated>
      {rows.length > 0 && (
        <Paginated count={placements.length} filters={[event]}>{(start, end) => (
          <section className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <h2 className="px-5 pt-4 font-semibold text-zinc-900">Placements and ranking points</h2>
            {event === "Poomsae" && <p className="px-5 pb-3 text-sm text-zinc-500">A division receives placements after all scores and any official tie-break order are recorded.</p>}
            {placements.length ? (
              <table className="competition-activity-table w-full text-left text-sm">
                <thead className="text-xs uppercase text-zinc-500"><tr>{["Division", "Athlete", "Place", "Points"].map((label) =>
                  <th scope="col" className="px-5 py-3" key={label}>{label}</th>)}</tr></thead>
                <tbody className="divide-y divide-gray-100">{placements.slice(start, end).map((row) => (
                  <tr key={`${row.division}:${row.athlete.id}`}>
                    <td data-label="Division" className="px-5 py-3">{row.division}</td><td data-label="Athlete" className="px-5 py-3">{row.athlete.athleteName}</td>
                    <td data-label="Place" className="px-5 py-3">{row.place}</td><td data-label="Points" className="px-5 py-3">{row.points.toFixed(2)}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : <p className="px-5 py-4 text-sm text-zinc-500">No confirmed placements yet.</p>}
          </section>
        )}</Paginated>
      )}
      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        {editing && <ResultEditor key={editing.id} row={editing} book={book} official={official}
          onCancel={() => setEditing(null)} onSave={(next, cleared) => {
            onSave(next);
            setEditing(null);
            setNotice(`${editing.id} result ${cleared ? "cleared" : "recorded"}.`);
          }} />}
      </Dialog>
    </>
  );
}

function ResultEditor({ row, book, official, onCancel, onSave }: {
  row: ScheduledActivity;
  book: ResultBook;
  official: string;
  onCancel: () => void;
  onSave: (book: ResultBook, cleared: boolean) => void;
}) {
  const existing = book.outcomes[row.id];
  const entrants = getActivityEntrants(book, row);
  const [first, setFirst] = useState(existing ? String(existing.event === "Kyorugi" ? existing.scores[0] : existing.score) : "");
  const [second, setSecond] = useState(existing?.event === "Kyorugi" ? String(existing.scores[1]) : "");
  const [winner, setWinner] = useState(existing?.event === "Kyorugi" ? String(existing.winnerId) : "");
  const [method, setMethod] = useState(existing?.event === "Kyorugi" ? existing.method : matchMethods[0]);
  const [tieOrder, setTieOrder] = useState(existing?.event === "Poomsae" ? String(existing.tieOrder ?? "") : "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [error, setError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const pointsWinner = first !== "" && second !== "" && Number(first) !== Number(second)
    ? entrants[Number(first) > Number(second) ? 0 : 1] : undefined;

  function commit(outcome?: Outcome) {
    try {
      onSave(updateOutcome(book, row, outcome), !outcome);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save the result.");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const audit = { recordedBy: official, recordedAt: new Date().toISOString(), notes: notes.trim() };
    commit(row.event === "Kyorugi" ? {
      ...audit, event: "Kyorugi", scores: [Number(first), Number(second)], winnerId: method === "Points" ? pointsWinner?.id ?? NaN : Number(winner), method,
    } : { ...audit, event: "Poomsae", score: Number(first), tieOrder: tieOrder ? Number(tieOrder) : undefined });
  }

  return (
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogTitle>{existing ? "Edit" : "Record"} {row.id} result</DialogTitle>
      <DialogDescription>{row.division} · {row.round}</DialogDescription>
      <form className="space-y-3" onSubmit={submit}>
        {row.event === "Kyorugi" ? <>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium">{entrants[0]?.athleteName} score
              <input className={input} type="number" required min="0" value={first} onChange={(e) => setFirst(e.target.value)} />
            </label>
            <label className="text-sm font-medium">{entrants[1]?.athleteName} score
              <input className={input} type="number" required min="0" value={second} onChange={(e) => setSecond(e.target.value)} />
            </label>
          </div>
          <label className="block text-sm font-medium">Result method
            <select className={input} value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
              {matchMethods.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          {method === "Points" ? (
            <p role="status" className="rounded-lg bg-gray-50 p-3 text-sm font-medium">
              {pointsWinner ? `Winner on points: ${pointsWinner.athleteName}` : first && second
                ? "Scores are tied. Confirm the deciding score or choose the official result method."
                : "Enter both scores to see the winner."}
            </p>
          ) : <label className="block text-sm font-medium">Confirmed winner
            <select className={input} required value={winner} onChange={(e) => setWinner(e.target.value)}>
              <option value="">Select winner</option>
              {entrants.map((athlete) => athlete && <option key={athlete.id} value={athlete.id}>{athlete.athleteName}</option>)}
            </select>
          </label>}
        </> : <>
          <label className="block text-sm font-medium">{entrants[0]?.athleteName} · Official judge score
            <input className={input} type="number" required min="0" max="10" step="0.01"
              value={first} onChange={(e) => setFirst(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">Official tie-break order (if tied)
            <input className={input} type="number" min="1" value={tieOrder} onChange={(e) => setTieOrder(e.target.value)} />
          </label>
        </>}
        <label className="block text-sm font-medium">Score notes
          <textarea className={input} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {confirmClear && <p className="text-sm text-red-700">Clearing this result removes its contribution to standings and tallies.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {existing && <button type="button" className={secondary}
            onClick={() => confirmClear ? commit() : setConfirmClear(true)}>
            {confirmClear ? "Confirm clear" : "Clear result"}
          </button>}
          <button type="button" className={secondary} onClick={onCancel}>Cancel</button>
          <button className={primary + " disabled:opacity-50"} disabled={row.event === "Kyorugi" && method === "Points" && !pointsWinner}>Confirm and save result</button>
        </div>
      </form>
    </DialogContent>
  );
}
