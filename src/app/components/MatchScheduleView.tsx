import type { TournamentDrawSettings } from "../lib/competitionDraw";
import { Paginated } from "./Paginated";
import { useState, type FormEvent } from "react";
import {
  assignmentError, defaultSettings, draftScheduleKey, formatTime, generateSchedule,
  publicScheduleRows, publishedScheduleKey, readScheduleData, scheduleDivisions, scheduleSource, toMinutes,
  type PublishedSchedule, type ScheduleDraft, type ScheduledActivity, type ScheduleSettings,
} from "../lib/matchSchedule";
import type { Registration } from "../lib/registrations";
import type { Tournament } from "./TournamentDialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const input = "mt-1 block min-w-0 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-zinc-800";
const primary = "rounded-lg role-primary-bg role-primary-bg-hover px-4 py-2 text-sm font-semibold text-white";
const secondary = "rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-gray-50 disabled:opacity-50";

export function MatchScheduleView({ registrations, tournaments, recordedSource, draft, onSaved, drawSettings, tournamentId, onResults, onDraw, onPublished }: {
  registrations: Registration[];
  tournaments: Tournament[];
  recordedSource?: string;
  draft?: ScheduleDraft;
  onSaved: (drafts: Record<string, ScheduleDraft>) => void;
  onDraw: () => void;
  drawSettings: Record<string, TournamentDrawSettings>;
  tournamentId: string;
  onResults: () => void;
  onPublished?: (tournamentId: string, publication: PublishedSchedule) => void;
}) {
  const [notice, setNotice] = useState("");
  const tournament = tournaments.find((item) => item.id === tournamentId);
  if (!tournament) return <p className="text-sm text-zinc-500">Scheduling is unavailable for this tournament record.</p>;
  const entries = registrations.filter((entry) => entry.tournament === (tournament.registrationName ?? tournament.name));

  return (
    <TournamentSchedule
      key={tournament.id}
      tournament={tournament}
      entries={entries}
      drawSettings={drawSettings[tournament.id]}
      draft={draft}
      recordedSource={recordedSource}
      onDraw={onDraw}
      notice={notice}
      setNotice={setNotice}
      onResults={onResults}
      onPublished={onPublished}
      save={(draft) => {
        const next = { ...readScheduleData<ScheduleDraft>(draftScheduleKey), [tournament.id]: draft };
        localStorage.setItem(draftScheduleKey, JSON.stringify(next));
        onSaved(next);
      }}
    />
  );
}

function TournamentSchedule({ tournament, entries, draft, drawSettings, recordedSource, notice, setNotice, save, onResults, onDraw, onPublished }: {
  onDraw: () => void;
  tournament: Tournament;
  entries: Registration[];
  draft?: ScheduleDraft;
  drawSettings?: TournamentDrawSettings;
  recordedSource?: string;
  notice: string;
  setNotice: (notice: string) => void;
  save: (draft: ScheduleDraft) => void;
  onResults: () => void;
  onPublished?: (tournamentId: string, publication: PublishedSchedule) => void;
}) {
  const published = readScheduleData<PublishedSchedule>(publishedScheduleKey)[tournament.id];
  const [selectedDay, setSelectedDay] = useState("");
  const [showSettings, setShowSettings] = useState(!draft);
  const [settings, setSettings] = useState(draft?.settings ?? {
    ...defaultSettings, start: tournament.startsAt || defaultSettings.start, end: tournament.endsAt || defaultSettings.end,
  });
  const [editing, setEditing] = useState<ScheduledActivity | null>(null);
  const [editTime, setEditTime] = useState("");
  const [editError, setEditError] = useState("");
  const [error, setError] = useState("");
  const source = scheduleSource(entries, tournament, drawSettings);
  const stale = draft && draft.source !== source;
  const resultsWouldChange = Boolean(recordedSource && recordedSource !== source);
  const rows = [...(draft?.activities ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date) || a.start - b.start || a.area - b.area);
  const approved = entries.filter(entry => entry.status === "approved");
  const { eligible, excluded } = scheduleDivisions(approved);
  const automatic = eligible.filter(label => !drawSettings?.[label]).length;

  const dates = [...new Set(rows.map((row) => row.date))];
  const visibleRows = selectedDay && dates.includes(selectedDay) ? rows.filter((row) => row.date === selectedDay) : rows;
  const publicRows = publicScheduleRows(rows, entries);
  const snapshotKey = (items: PublishedSchedule["activities"]) => JSON.stringify(items.map((row) =>
    [row.id, row.date, row.start, row.duration, row.area, row.division, row.round, row.competitors, row.forms ?? [], row.participants, row.previousMatches]));
  const isPublished = Boolean(published && published.tournament === tournament.name &&
    snapshotKey(published.activities) === snapshotKey(publicRows));
  const publicationStatus = stale ? "Needs regeneration"
    : isPublished ? "Published" : published ? "Unpublished changes" : "Draft";

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resultsWouldChange) return;
    setError("");
    setNotice("");
    try {
      save(generateSchedule(entries, tournament, settings, drawSettings));
      setShowSettings(false);
      setSelectedDay("");
      setNotice("Draft generated. Review the assignments, then publish when ready.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save the draft schedule.");
    }
  }

  function saveAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !editing || stale) return;
    const row = { ...editing, start: toMinutes(editTime) };
    const conflict = assignmentError(row, draft.activities, draft.settings, tournament);
    if (conflict) {
      setEditError(conflict);
      return;
    }
    try {
      save({ ...draft, activities: draft.activities.map((item) => item.id === row.id ? row : item) });
      setNotice(`${row.id} assignment saved to the draft.`);
      setEditing(null);
    } catch {
      setEditError("Could not save the assignment in this browser.");
    }
  }

  function publish() {
    if (!draft || stale) return;
    setError("");
    setNotice("");
    try {
      const record = { tournament: tournament.name, activities: publicRows, publishedAt: new Date().toISOString() };
      const saved = readScheduleData<PublishedSchedule>(publishedScheduleKey);
      localStorage.setItem(publishedScheduleKey, JSON.stringify({ ...saved, [tournament.id]: record }));
      onPublished?.(tournament.id, record);
      setNotice("Schedule published. Guests can now see these assignments.");
    } catch {
      setError("Could not publish the schedule in this browser.");
    }
  }

  return (
    <>
      {draft && <button type="button" className={secondary} aria-expanded={showSettings}
        onClick={() => setShowSettings(!showSettings)}>
        {showSettings ? "Hide scheduling settings" : "Change scheduling settings"}
      </button>}
      {(showSettings || !draft) && <form onSubmit={generate} className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <div>
          <h2 className="font-semibold text-zinc-900">Set competition hours and mats</h2>
          <p className="text-sm text-zinc-500">{approved.length} registered {approved.length === 1 ? "entry" : "entries"} · {eligible.length} eligible {eligible.length === 1 ? "division" : "divisions"}</p>
        </div>
        <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          {!eligible.length ? <p>No activities to schedule. Each division needs two registered Kyorugi entries or one Poomsae entry.</p>
            : automatic > 0 && <p>{automatic} {automatic === 1 ? "division uses" : "divisions use"} the default order. Review seeds and required forms before scheduling.</p>}
          {excluded > 0 && <p>Kyorugi divisions with only one registered athlete are excluded.</p>}
          <button type="button" onClick={onDraw} className="font-semibold text-blue-700 hover:underline">Review draws</button>
        </div>
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {([["start", "Day starts"], ["end", "Day ends"]] as const).map(([key, label]) => (
            <label key={key} className="text-sm font-medium text-zinc-700">{label}
              <input type="time" className={input} required value={settings[key]}
                onChange={(event) => setSettings({ ...settings, [key]: event.target.value })} />
            </label>
          ))}
          {([["areas", "Available rings or mats", 20], ["matchMinutes", "Minutes per bout", 720],
            ["performanceMinutes", "Minutes per Poomsae entry", 720]] as const).map(([key, label, max]) => (
            <label key={key} className="text-sm font-medium text-zinc-700">{label}
              <input type="number" min="1" max={max} className={input} required value={settings[key] || ""}
                onChange={(event) => setSettings({ ...settings, [key]: Number(event.target.value) })} />
            </label>
          ))}
        </div>
        <p className="text-xs text-zinc-500">Include all required forms in each Poomsae entry’s time allowance.</p>
        {draft && <p className="text-sm text-amber-800">Rebuilding replaces manual assignments. The published schedule stays visible until you publish changes.</p>}
        <button className={primary + " disabled:opacity-50"} disabled={resultsWouldChange || !eligible.length}>{draft ? "Rebuild draft schedule" : "Create draft schedule"}</button>
      </form>}

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      {resultsWouldChange ? (
        <p role="alert" className="text-sm text-amber-800">The draw, registered entries, or dates differ from the schedule used to record results. Restore the schedule inputs before regenerating.</p>
      ) : stale && <p role="alert" className="text-sm text-amber-800">The draw, registered entries, or tournament dates changed. Regenerate the draft before editing or publishing.</p>}

      {draft && (
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-zinc-900">Schedule assignments</h2>
              <p className="mt-1 text-sm text-zinc-600">{rows.length} activities, {publicationStatus}</p>
              {published && !isPublished && <p className="text-xs text-zinc-500">Viewers still see the last published schedule.</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {!isPublished && <button className={primary + " disabled:opacity-50"} disabled={stale} onClick={publish}>
                {published ? "Publish changes" : "Publish schedule"}
              </button>}
              <button className={isPublished ? primary : secondary} disabled={stale} onClick={onResults}>Open Competition Results</button>
            </div>
          </div>
          {dates.length > 1 && <label className="block max-w-xs px-5 py-3 text-sm font-medium text-zinc-700">
            Show assignments for
            <select className={input} value={dates.includes(selectedDay) ? selectedDay : ""}
              onChange={(event) => setSelectedDay(event.target.value)}>
              <option value="">All dates</option>
              {dates.map((date) => <option key={date}>{date}</option>)}
            </select>
          </label>}
          <Paginated count={visibleRows.length} filters={[selectedDay]}>{(start, end) => (
            <div className="overflow-x-auto">
              <table className="competition-activity-table w-full min-w-[700px] text-left text-sm">
                <thead className="bg-gray-50 text-xs font-semibold uppercase text-zinc-500">
                  <tr>{["Date and time", "Ring or mat", "Activity", "Competitors", "Actions"].map((heading) =>
                    <th key={heading} scope="col" className="px-5 py-3">{heading}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visibleRows.slice(start, end).map((row) => (
                    <tr key={row.id}>
                      <td data-label="Date and time" className="whitespace-nowrap px-5 py-3">{row.date}<br />{formatTime(row.start)}–{formatTime(row.start + row.duration)}</td>
                      <td data-label="Ring or mat" className="whitespace-nowrap px-5 py-3">Mat {row.area}</td>
                      <td data-label="Activity" className="px-5 py-3"><span className="font-medium">{row.id} · {row.round}</span><br />{row.division}</td>
                      <td data-label="Competitors" className="px-5 py-3">{row.competitors}
                        {row.forms?.length ? <p className="text-xs text-zinc-500">{row.forms.join(", ")}</p> : null}</td>
                      <td data-label="" className="px-5 py-3"><button className={secondary} disabled={stale}
                        aria-label={`Edit assignment for ${row.id}`} onClick={() => {
                          setEditing(row);
                          setEditTime(formatTime(row.start));
                          setEditError("");
                        }}>Edit</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}</Paginated>
        </section>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        {editing && draft && (
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogTitle>Edit {editing.id} assignment</DialogTitle>
            <DialogDescription>{editing.division} · {editing.round}</DialogDescription>
            <form onSubmit={saveAssignment} className="space-y-4">
              <label className="block text-sm font-medium">Date
                <input className={input} required type="date" value={editing.date}
                  min={tournament.date} max={tournament.endDate}
                  onChange={(event) => setEditing({ ...editing, date: event.target.value })} />
              </label>
              <label className="block text-sm font-medium">Start time
                <input className={input} required type="time" value={editTime}
                  onChange={(event) => setEditTime(event.target.value)} />
              </label>
              <label className="block text-sm font-medium">Ring or mat
                <select className={input} value={editing.area}
                  onChange={(event) => setEditing({ ...editing, area: Number(event.target.value) })}>
                  {Array.from({ length: draft.settings.areas }, (_, index) => index + 1)
                    .map((area) => <option key={area} value={area}>Mat {area}</option>)}
                </select>
              </label>
              {editError && <p role="alert" className="text-sm text-red-700">{editError}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" className={secondary} onClick={() => setEditing(null)}>Cancel</button>
                <button className={primary}>Save assignment</button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
