import { useState } from "react";
import { Paginated } from "./Paginated";
import { CalendarDays, MapPin } from "lucide-react";
import { dateFromKey } from "../lib/tournamentCalendar";
import { useTournamentCatalog } from "../lib/tournamentCatalog";
import { divisionLabel, readTournamentRegistrations } from "../lib/registrations";
import { publishedCompetitionSchedules } from "../lib/publishedResults";
import { formatTime, publishedScheduleKey, readScheduleData, type PublishedSchedule } from "../lib/matchSchedule";
import { registrationPeriod } from "../lib/tournamentTiming";
import { tournamentDates } from "./TournamentDialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

export const coachCompetitionHeading = "rounded-2xl border border-emerald-200 bg-linear-to-br from-white to-emerald-50 p-5 sm:p-7";
const secondary = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50";
const primary = "rounded-lg role-primary-bg role-primary-bg-hover px-3 py-2 text-sm font-semibold text-white";

export function CoachTournaments({ initialId, team, onCalendar, onRegister, onSchedule }: {
  initialId?: string; team?: string;
  onCalendar: (id: string) => void; onRegister: (id: string) => void; onSchedule: (id: string) => void;
}) {
  const { tournaments } = useTournamentCatalog();
  const [selectedId, setSelectedId] = useState(initialId);
  const [openOnly, setOpenOnly] = useState(false);
  const [query, setQuery] = useState("");
  const selected = tournaments.find(item => item.id === selectedId);
  const schedules = readScheduleData<PublishedSchedule>(publishedScheduleKey);
  const registrations = readTournamentRegistrations().filter(item => item.team === team);
  const visible = [...tournaments].filter(item =>
    (!openOnly || item.status === "Registration Open") &&
    `${item.name} ${item.venue}`.toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a, b) => a.date.localeCompare(b.date));

  return <div className="space-y-5">
    <header className={coachCompetitionHeading}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Tournaments</h1>
      <p className="mt-1 text-sm text-slate-600">Browse events, check division requirements, and register your roster athletes.</p>
    </header>
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <input type="search" aria-label="Search tournaments by name or venue" placeholder="Search by tournament or venue"
        value={query} onChange={event => setQuery(event.target.value)}
        className="w-full max-w-sm rounded-lg border border-slate-200 px-3 py-2 text-sm" />
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className="role-accent" checked={openOnly} onChange={event => setOpenOnly(event.target.checked)} />
        Registration open only
      </label>
    </div>
    {!visible.length && <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">No tournaments match these filters.</p>}
    <Paginated count={visible.length} filters={[query, openOnly]}>{(start, end) => (
      <ul className="grid gap-4 xl:grid-cols-2">
        {visible.slice(start, end).map(event => {
          const entries = registrations.filter(entry => entry.tournament === (event.registrationName ?? event.name));
          return <li key={event.id} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="font-semibold text-slate-950 [overflow-wrap:anywhere]">{event.name}</h2>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${event.status === "Registration Open" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{event.status}</span>
            </div>
            <div className="mt-3 flex-1 space-y-1.5 text-sm text-slate-600">
              <p className="flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-4 shrink-0" />{tournamentDates(event)}</p>
              <p className="flex items-center gap-2"><MapPin aria-hidden="true" className="size-4 shrink-0" />{event.venue}</p>
              {registrationPeriod(event) && <p>Registration · {registrationPeriod(event)}</p>}
              {team && <p>{entries.length} team {entries.length === 1 ? "entry" : "entries"} · {entries.filter(entry => entry.status === "approved").length} registered</p>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <button type="button" className={secondary} onClick={() => setSelectedId(event.id)}>View details</button>
              {team && event.status === "Registration Open" &&
                <button type="button" className={primary} onClick={() => onRegister(event.id)}>Register an athlete</button>}
              {Boolean(schedules[event.id]?.activities.length) &&
                <button type="button" className={secondary} onClick={() => onSchedule(event.id)}>Published schedule</button>}
            </div>
          </li>;
        })}
      </ul>
    )}</Paginated>
    {selected && <Dialog open onOpenChange={open => { if (!open) setSelectedId(undefined); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-white text-slate-950 sm:max-w-xl">
        <DialogTitle>{selected.name}</DialogTitle>
        <DialogDescription>{tournamentDates(selected)} · {selected.venue} · {selected.status}</DialogDescription>
        {registrationPeriod(selected) && <p className="text-sm">Registration · {registrationPeriod(selected)}</p>}
        <section>
          <h3 className="mb-2 text-sm font-semibold">Division requirements</h3>
          {!selected.divisions.length && <p className="text-sm text-slate-600">No divisions have been announced.</p>}
          <Paginated count={selected.divisions.length} filters={[selected.id]}>{(start, end) => (
            <ul className="space-y-2">
              {selected.divisions.slice(start, end).map(division => <li key={division.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                <p className="font-semibold">{division.event} · {division.age} · {division.gender}</p>
                <p className="text-slate-600">{division.belt}{division.weight && ` · ${division.weight}`}</p>
              </li>)}
            </ul>
          )}</Paginated>
        </section>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondary} onClick={() => onCalendar(selected.id)}>View in calendar</button>
          {team && selected.status === "Registration Open" &&
            <button type="button" className={primary} onClick={() => onRegister(selected.id)}>Register an athlete</button>}
          {Boolean(schedules[selected.id]?.activities.length) &&
            <button type="button" className={secondary} onClick={() => onSchedule(selected.id)}>Published schedule</button>}
        </div>
      </DialogContent>
    </Dialog>}
  </div>;
}

export function CoachPublishedSchedules({ initialId, team, onTournament }: {
  initialId?: string; team?: string; onTournament: (id: string) => void;
}) {
  const { tournaments } = useTournamentCatalog();
  const [selection, setSelection] = useState(initialId ?? "");
  const [teamOnly, setTeamOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [preferredLayout, setLayout] = useState<"schedule" | "brackets">("schedule");
  const schedules = publishedCompetitionSchedules();
  const options = tournaments.filter(event => schedules[event.id]?.activities.length || event.id === initialId);
  const event = options.find(item => item.id === selection) ?? options[0];
  const published = event && schedules[event.id];
  const approvedEntries = event && teamOnly && team ? readTournamentRegistrations().filter(entry =>
    entry.status === "approved" && entry.team === team && entry.tournament === (event.registrationName ?? event.name)) : [];
  const nameKey = (name: string) => name.trim().toLowerCase();
  const search = nameKey(query);
  const activities = published?.activities ?? [];
  const hasBrackets = activities.some(row => row.event === "Kyorugi");
  const layout = hasBrackets ? preferredLayout : "schedule";
  const rows = activities.filter(row => {
    if (layout === "brackets" && row.event !== "Kyorugi") return false;
    const names = (row.event === "Kyorugi" ? row.competitors.split(" vs ") : [row.competitors]).map(nameKey);
    return (layout === "brackets" || !teamOnly || approvedEntries.some(entry => divisionLabel(entry) === row.division && names.includes(nameKey(entry.athleteName)))) &&
      nameKey(`${row.competitors} ${row.division} ${row.round} ${row.id}`).includes(search);
  }).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.area - b.area);

  return <div className="space-y-5">
    <header className={coachCompetitionHeading}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Published Schedules</h1>
      <p className="mt-1 text-sm text-slate-600">View official match rounds, performance order, times, and competition areas.</p>
    </header>
    {event && <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <label className="min-w-0 flex-1 basis-52 text-sm font-semibold text-slate-800">Tournament
        <select value={event.id} onChange={change => setSelection(change.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal">
          {options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <button type="button" className={secondary} onClick={() => onTournament(event.id)}>Tournament details</button>
      <label className="min-w-0 flex-1 basis-52 text-sm font-semibold text-slate-800">Search schedule
        <input type="search" value={query} onChange={change => setQuery(change.target.value)}
          placeholder="Athlete, division, or match ID" className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" />
      </label>
      {team && layout === "schedule" && <label className="flex items-center gap-2 py-2 text-sm text-slate-700">
        <input type="checkbox" className="role-accent" checked={teamOnly} onChange={change => setTeamOnly(change.target.checked)} />
        Named team athletes only
      </label>}
    </div>}
    {hasBrackets && <div role="group" aria-label="Schedule view" className="flex w-fit flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
      {([["schedule", "By date"], ["brackets", "Kyorugi match progression"]] as const).map(([value, label]) =>
        <button type="button" key={value} aria-pressed={layout === value} onClick={() => setLayout(value)}
          className={`rounded-lg px-3 py-2 text-sm font-semibold ${layout === value ? "bg-emerald-50 text-emerald-800" : "text-slate-600 hover:bg-slate-50"}`}>{label}</button>)}
    </div>}
    {teamOnly && layout === "schedule" && activities.length > 0 && <p className="text-sm text-slate-600">Use the full schedule to see later rounds with opponents still to be decided.</p>}
    {!rows.length && <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
      {activities.length ? "No published activities match these filters." : event ? "The official has not published a schedule for this tournament." : "No tournament schedules have been published yet."}
    </p>}
    <Paginated count={rows.length} disabled={layout === "brackets"} filters={[query, teamOnly, selection, layout]}>{(start, end) => {
      const groups = new Map<string, typeof rows>();
      for (const row of rows.slice(start, end)) {
        const key = layout === "brackets" ? row.division : row.date;
        const group = groups.get(key);
        if (group) group.push(row);
        else groups.set(key, [row]);
      }
      return [...groups].map(([key, group]) => <section key={key} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <h2 className="border-b border-slate-100 px-5 py-4 font-semibold text-slate-950">{layout === "brackets" ? key : dateFromKey(key).toLocaleDateString("en-PH", { dateStyle: "full" })}</h2>
        <ol className="divide-y divide-slate-100">
          {group.map(row => <li key={row.id} className="grid gap-2 px-5 py-4 text-sm sm:grid-cols-[11rem_1fr]">
            <div>
              <p className="font-semibold tabular-nums text-slate-950">{formatTime(row.start)} – {formatTime(row.start + row.duration)}</p>
              <p className="text-slate-600">{layout === "brackets" && <>{row.date} · </>}Area {row.area} · {row.id}</p>
            </div>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="font-semibold text-slate-950">{row.competitors}</p>
              <p className="text-slate-600">{row.division} · {row.round}</p>
              {Boolean(row.forms?.length) && <p className="text-slate-600">Forms: {row.forms?.join(", ")}</p>}
            </div>
          </li>)}
        </ol>
      </section>);
    }}</Paginated>
  </div>;
}
