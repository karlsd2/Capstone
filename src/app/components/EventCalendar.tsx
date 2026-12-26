import { useTournamentCatalog } from "../lib/tournamentCatalog";
import { Paginated } from "./Paginated";
import { assignmentNames, calendarConflicts, calendarStart, calendarStatuses, dateFromKey, dateKey, occursOn, upcomingTournaments, type CalendarStatus } from "../lib/tournamentCalendar";
import { publishedCompetitionSchedules } from "../lib/publishedResults";
import { formatTime, publishedAthleteSchedule, type PublishedSchedule } from "../lib/matchSchedule";
import { registrationPeriod } from "../lib/tournamentTiming";
import { tournamentDates, type Tournament } from "./TournamentDialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Search,
} from "lucide-react";

type DisplayStatus = CalendarStatus;
type CalendarView = "Month" | "Week" | "Day" | "List";
type CalendarAudience = "official" | "coach" | "athlete" | "guest";

const audienceCopy: Record<CalendarAudience, string> = {
  official: "Check tournament dates, venue bookings and official assignments.",
  coach: "Plan team participation around registration and competition dates.",
  athlete: "Browse tournament dates and check your published match times, areas, and bracket progression.",
  guest: "Browse published tournament dates, venues, and event status.",
};

const statusStyles: Record<DisplayStatus, string> = {
  Upcoming: "border-blue-200 bg-blue-50 text-blue-700",
  "Registration Open": "border-blue-200 bg-blue-50 text-blue-700",
  "Registration Closed": "border-zinc-200 bg-zinc-100 text-zinc-600",
  Ongoing: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Completed: "border-zinc-200 bg-zinc-100 text-zinc-600",
  Cancelled: "border-red-200 bg-red-50 text-red-700",
  "Scheduling conflict": "border-amber-300 bg-amber-50 text-amber-800",
};

const eventDate = (event: Tournament) => dateFromKey(event.date);
const eventTime = (event: Tournament) =>
  event.startsAt && event.endsAt ? `${event.startsAt} to ${event.endsAt}` : "Time to be announced";

function StatusBadge({ status }: { status: DisplayStatus }) {
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusStyles[status]}`}>{status}</span>;
}

export function EventCalendar({ audience, athlete, initialDate, initialTournament, onTournament, onSchedule, onRegister }: {
  audience: CalendarAudience;
  athlete?: { athleteId: string; team: string };
  initialTournament?: string;
  initialDate?: string;
  onTournament?: (id: string) => void;
  onSchedule?: (id: string) => void;
  onRegister?: (id: string) => void;
}) {
  const { tournaments: events } = useTournamentCatalog();
  const operations = audience === "official";
  const guest = audience === "guest";
  const conflicts = useMemo(() => new Map(events.map((event) =>
    [event.id, operations ? calendarConflicts(event, events) : []])), [events, operations]);
  const published = publishedCompetitionSchedules();
  const displayStatus = (event: Tournament) => conflicts.get(event.id)?.length ? "Scheduling conflict" : event.status;
  const [view, setView] = useState<CalendarView>(initialDate ? "Day" : athlete ? "List" : "Month");
  const [personalOnly, setPersonalOnly] = useState(false);
  const [cursor, setCursor] = useState(() => initialDate ? dateFromKey(initialDate) : calendarStart(events, initialTournament));
  const [query, setQuery] = useState("");
  const [venue, setVenue] = useState("All venues");
  const [status, setStatus] = useState<"All statuses" | DisplayStatus>("All statuses");
  const [eventType, setEventType] = useState("");
  const [selectedId, setSelectedId] = useState(initialTournament);
  const selected = events.find((event) => event.id === selectedId);

  const personalSchedules = new Map(athlete ? events.map(event =>
    [event.id, publishedAthleteSchedule(published[event.id], athlete)] as const) : []);
  const visibleEvents = personalOnly ? events.filter(event => personalSchedules.get(event.id)?.length) : events;
  const venues = [...new Set(events.map((event) => event.venue))];
  const filteredEvents = visibleEvents.filter((event) =>
    (guest ? query.trim().toLowerCase().split(/\s+/).every(term => `${event.name} ${event.venue}`.toLowerCase().includes(term))
      : event.name.toLowerCase().includes(query.trim().toLowerCase())) &&
    (!guest || !eventType || event.divisions.some(division => division.event === eventType)) &&
    (venue === "All venues" || event.venue === venue) &&
    (status === "All statuses" || (status === "Scheduling conflict" ? displayStatus(event) === status : event.status === status)));
  const todayKey = guest ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) : dateKey(new Date());
  const upcomingEvents = upcomingTournaments(guest ? filteredEvents : visibleEvents, todayKey);
  const statuses = operations ? calendarStatuses : calendarStatuses.filter((item) => item !== "Scheduling conflict");
  const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const mondayOffset = (monthStart.getDay() + 6) % 7;
  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const selectedKey = dateKey(cursor);
  const guestHasFilters = Boolean(query || venue !== "All venues" || status !== "All statuses" || eventType);
  const monthEvents = filteredEvents.filter(event => event.date <= dateKey(new Date(cursor.getFullYear(), cursor.getMonth(), daysInMonth)) &&
    (event.endDate || event.date) >= dateKey(monthStart));
  const nearestMatch = upcomingEvents[0] ?? [...filteredEvents].sort((a, b) => b.date.localeCompare(a.date))[0];
  function clearGuestFilters() {
    setQuery(""); setVenue("All venues"); setStatus("All statuses"); setEventType("");
  }
  const weekStart = new Date(cursor);
  weekStart.setDate(cursor.getDate() - ((cursor.getDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart);
    day.setDate(weekStart.getDate() + index);
    return day;
  });
  const weekLabel = `${weekStart.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })} – ${weekDays[6].toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}`;

  const move = (direction: number) => {
    const next = new Date(cursor);
    if (view === "Month" || view === "List") next.setMonth(next.getMonth() + direction, 1);
    else if (view === "Week") next.setDate(next.getDate() + direction * 7);
    else next.setDate(next.getDate() + direction);
    setCursor(next);
  };

  const EventCard = ({ event, compact = false }: { event: Tournament; compact?: boolean }) => {
    const warnings = conflicts.get(event.id) ?? [];
    return (
      <button type="button" onClick={() => setSelectedId(event.id)} className={`w-full rounded-xl border bg-white text-left transition-shadow hover:shadow-md ${warnings.length ? "border-amber-300" : "border-gray-200"} ${compact ? "p-2" : "p-4"}`}>
        <div className="flex items-start justify-between gap-2">
          <p className={`${compact ? "text-xs" : "text-sm"} font-bold leading-snug text-zinc-900`}>{event.name}</p>
          {!compact && <StatusBadge status={displayStatus(event)} />}
        </div>
        {guest && !compact && <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-600"><CalendarDays className="size-3 shrink-0" />{tournamentDates(event)}</p>}
        <p className={`mt-1 flex items-center gap-1.5 text-zinc-500 ${compact ? "text-[10px]" : "text-xs"}`}><Clock3 className="size-3" />{eventTime(event)}{guest && event.startsAt && event.endsAt ? " PHT" : ""}</p>
        {!compact && <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><MapPin className="size-3" />{event.venue}</p>}
        {guest && !compact && <div className="mt-3 flex flex-wrap items-center gap-2">
          {[...new Set(event.divisions.map(division => division.event))].map(type => <span key={type} className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-600">{type}</span>)}
          <span className="ml-auto text-xs font-semibold text-red-700">View details</span>
        </div>}
        {!compact && Boolean(personalSchedules.get(event.id)?.length) && <p className="mt-2 text-xs font-semibold text-red-700">My published schedule available</p>}
        {warnings.length > 0 && <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-amber-700"><AlertTriangle className="size-3" />Review assignments</p>}
      </button>
    );
  };

  const renderCalendarView = () => {
    if (view === "Week") return (
      <div className="grid min-w-[900px] grid-cols-7 gap-2">
        {weekDays.map((day) => {
          const dayEvents = filteredEvents.filter((event) => occursOn(event, dateKey(day)));
          return <div key={dateKey(day)} className="min-h-72 rounded-xl border border-gray-200 bg-zinc-50/60 p-2"><button onClick={() => { setCursor(day); setView("Day"); }} className={`mb-2 w-full rounded-lg py-2 text-center ${dateKey(day) === selectedKey ? "role-primary-bg text-white" : "text-zinc-600 hover:bg-white"}`}><span className="block text-[10px] font-bold uppercase">{day.toLocaleDateString("en-US", { weekday: "short" })}</span><span className="text-lg font-bold">{day.getDate()}</span></button><div className="space-y-2">{dayEvents.map((event) => <EventCard key={event.id} event={event} compact />)}{dayEvents.length === 0 && <p className="py-6 text-center text-[10px] text-zinc-400">No events</p>}</div></div>;
        })}
      </div>
    );
    if (view === "Day") {
      const dayEvents = filteredEvents.filter((event) => occursOn(event, selectedKey)).sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
      return <Paginated count={dayEvents.length} filters={[selectedKey, query, venue, status, personalOnly, view, eventType]}>{(start, end) => (
        <div className="space-y-3">{dayEvents.slice(start, end).map((event) => <EventCard key={event.id} event={event} />)}{dayEvents.length === 0 && <EmptyCalendar text="No events scheduled for this day." />}</div>
      )}</Paginated>;
    }
    if (view === "List") {
      const firstDay = dateKey(monthStart);
      const lastDay = dateKey(new Date(cursor.getFullYear(), cursor.getMonth(), daysInMonth));
      const listEvents = filteredEvents.filter((event) => event.date <= lastDay && (event.endDate || event.date) >= firstDay)
        .sort((a, b) => a.date.localeCompare(b.date));
      return <Paginated count={listEvents.length} filters={[selectedKey, query, venue, status, personalOnly, view, eventType]}>{(start, end) => (
        <div className="space-y-3">{listEvents.slice(start, end).map((event) => <div key={event.id} className="grid gap-3 sm:grid-cols-[120px_1fr]"><div className="rounded-xl bg-zinc-100 p-3 text-center"><p className="text-xs font-semibold text-zinc-500">{eventDate(event).toLocaleDateString("en-US", { weekday: "short" })}</p><p className="text-2xl font-bold text-zinc-900">{eventDate(event).getDate()}</p></div><EventCard event={event} /></div>)}{listEvents.length === 0 && <EmptyCalendar text="No events match the selected filters." />}</div>
      )}</Paginated>;
    }
    return (
      <div className="grid grid-cols-7 gap-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day} className="pb-2 text-center text-[10px] font-bold uppercase tracking-wide text-zinc-400 sm:text-xs">{day}</span>)}
        {Array.from({ length: mondayOffset }).map((_, index) => <span key={`empty-${index}`} />)}
        {Array.from({ length: daysInMonth }, (_, index) => index + 1).map((day) => {
          const dayDate = new Date(cursor.getFullYear(), cursor.getMonth(), day);
          const dayKey = dateKey(dayDate);
          const dayEvents = filteredEvents.filter((event) => occursOn(event, dayKey));
          if (guest) return <button key={day} type="button"
            aria-label={`${dayDate.toLocaleDateString("en-PH", { dateStyle: "full" })}, ${dayEvents.length} events`}
            aria-current={dayKey === todayKey ? "date" : undefined}
            onClick={() => { setCursor(dayDate); setView("Day"); }}
            className={`min-w-0 min-h-16 rounded-lg border p-1.5 text-left transition-colors sm:min-h-28 ${dayKey === selectedKey ? "border-red-300 bg-red-50/50" : "border-slate-100 hover:border-slate-300 hover:bg-slate-50"}`}>
            <span className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold ${dayKey === todayKey ? "bg-red-700 text-white" : "text-slate-700"}`}>{day}</span>
            {dayEvents.length > 0 && <span className="mt-1 block rounded bg-red-50 px-1 py-0.5 text-center text-[10px] font-semibold text-red-800 sm:hidden">{dayEvents.length}</span>}
            <span className="mt-1 hidden space-y-1 sm:block">{dayEvents.slice(0, 2).map(event => <span key={event.id} title={event.name} className={`block truncate rounded px-1.5 py-1 text-[10px] font-medium ${statusStyles[displayStatus(event)]}`}>{event.name}</span>)}{dayEvents.length > 2 && <span className="block text-[10px] font-semibold text-slate-500">+{dayEvents.length - 2} more</span>}</span>
          </button>;
          return <button key={day} type="button" onClick={() => { setCursor(dayDate); setView("Day"); }} className={`min-h-20 rounded-xl border p-1.5 text-left transition-colors sm:min-h-28 ${dayKey === selectedKey ? "role-primary-border role-primary-soft" : "border-gray-100 hover:border-gray-200 hover:bg-zinc-50"}`}><span className="text-xs font-semibold text-zinc-600">{day}</span><span className="mt-1 block space-y-1">{dayEvents.slice(0, 2).map((event) => <span key={event.id} className={`block truncate rounded px-1.5 py-1 text-[9px] font-semibold ${statusStyles[displayStatus(event)]}`}>{event.name}</span>)}{dayEvents.length > 2 && <span className="block text-[9px] font-semibold text-zinc-400">+{dayEvents.length - 2} more</span>}</span></button>;
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <header className={audience === "coach" ? "rounded-2xl border border-emerald-200 bg-linear-to-br from-white to-emerald-50 p-5 sm:p-7" : undefined}>
        <h1 className={audience === "coach" ? "text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl" : "text-2xl font-bold text-zinc-900"}>Event Calendar</h1>
        <p className="mt-1 text-sm text-slate-600">{audienceCopy[audience]}</p>
      </header>

      {athlete && <section className="rounded-xl border border-zinc-200 border-l-4 border-l-red-600 bg-white p-4">
        <div role="group" aria-label="Tournaments to display" className="flex flex-wrap gap-2">
          {[false, true].map(personal => <button key={String(personal)} type="button"
            aria-pressed={personalOnly === personal} onClick={() => setPersonalOnly(personal)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${personalOnly === personal ? "bg-red-600 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}>
            {personal ? "My published schedule" : "All tournaments"}
          </button>)}
        </div>
        {personalOnly && !visibleEvents.length && <p className="mt-3 text-sm text-zinc-600">No published schedule is linked to your athlete record yet.</p>}
      </section>}

      {guest ? <section aria-label="Calendar filters" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1fr_1fr]">
          <label className="block min-w-0 text-xs font-semibold text-slate-600">Search events
            <span className="relative mt-1.5 block"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tournament or venue…" className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-normal focus:outline-red-600" />
            </span>
          </label>
          <label className="block min-w-0 text-xs font-semibold text-slate-600">Venue
            <select value={venue} onChange={e => setVenue(e.target.value)} className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal focus:outline-red-600"><option>All venues</option>{venues.map(item => <option key={item}>{item}</option>)}</select>
          </label>
          <label className="block min-w-0 text-xs font-semibold text-slate-600">Status
            <select value={status} onChange={e => setStatus(e.target.value as typeof status)} className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal focus:outline-red-600"><option>All statuses</option>{statuses.map(item => <option key={item}>{item}</option>)}</select>
          </label>
          <label className="block min-w-0 text-xs font-semibold text-slate-600">Event type
            <select value={eventType} onChange={e => setEventType(e.target.value)} className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal focus:outline-red-600"><option value="">All events</option><option>Kyorugi</option><option>Poomsae</option></select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p role="status" className="text-sm text-slate-600">{filteredEvents.length} of {events.length} tournaments match filters</p>
          <button type="button" onClick={clearGuestFilters} disabled={!guestHasFilters} className="text-sm font-semibold text-red-700 hover:underline disabled:text-slate-400 disabled:no-underline">Clear filters</button>
        </div>
      </section> : <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 lg:grid-cols-[1fr_220px_190px]">
        <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" /><input aria-label="Filter by tournament name" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter by tournament name" className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none role-focus-border" /></div>
        <select value={venue} onChange={(event) => setVenue(event.target.value)} aria-label="Filter by venue" className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-zinc-600"><option>All venues</option>{venues.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={status} onChange={(event) => setStatus(event.target.value as typeof status)} aria-label="Filter by status" className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-zinc-600"><option>All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select>
      </div>}

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2"><button onClick={() => move(-1)} aria-label="Previous period" className="rounded-lg border border-gray-200 p-2 text-zinc-500 hover:bg-gray-50"><ChevronLeft className="size-4" /></button><div className="min-w-0 flex-1 text-center sm:min-w-44"><p className="font-bold text-zinc-900">{view === "Day" ? cursor.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : guest && view === "Week" ? weekLabel : monthLabel}</p></div><button onClick={() => move(1)} aria-label="Next period" className="rounded-lg border border-gray-200 p-2 text-zinc-500 hover:bg-gray-50"><ChevronRight className="size-4" /></button></div>
            <div className="flex rounded-lg bg-zinc-100 p-1">{(["Month", "Week", "Day", "List"] as CalendarView[]).map((item) => <button key={item} aria-pressed={view === item} onClick={() => setView(item)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${view === item ? "role-primary-bg text-white shadow-sm" : "text-zinc-500 hover:text-zinc-800"}`}>{item}</button>)}</div>
          </div>
          {guest && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setCursor(dateFromKey(todayKey))} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Today</button>
              {nearestMatch && <button type="button" onClick={() => { setCursor(dateFromKey(nearestMatch.date)); setView("Month"); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50">{upcomingEvents.length ? "Next matching event" : "Latest matching event"}</button>}
              <label className="sr-only" htmlFor="guest-calendar-month">Jump to month</label>
              <input id="guest-calendar-month" type="month" value={selectedKey.slice(0, 7)} onChange={e => { if (e.target.value) setCursor(dateFromKey(e.target.value + "-01")); }} className="min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-700" />
            </div>
            <p className="text-xs text-slate-500">{view === "Month" || view === "List" ? `${monthEvents.length} tournaments this month` : "Philippine Time (PHT)"}</p>
          </div>}
          {guest && view === "Month" && <p className="px-4 pt-3 text-xs text-slate-500 sm:px-5">Select a date to see its events. Event counts are shown on smaller screens.</p>}
          <div className="overflow-x-auto p-4 sm:p-5">{renderCalendarView()}</div>
          {guest && view === "Month" && !monthEvents.length && <div className="mx-4 mb-4 rounded-xl bg-slate-50 p-3 text-center text-sm text-slate-600">
            No matching events this month.{nearestMatch && <button type="button" onClick={() => setCursor(dateFromKey(nearestMatch.date))} className="ml-2 font-semibold text-red-700 underline">Go to matching event</button>}
          </div>}
          <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-gray-100 px-5 py-3">{statuses.map((item) => <span key={item} className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-500"><span className={`size-2 rounded-full border ${statusStyles[item]}`} />{item}</span>)}</div>
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-gray-200 bg-white p-5"><div className="flex items-center gap-2"><CalendarDays className="role-primary-text size-5" /><h2 className="font-bold text-zinc-900">Upcoming Events</h2></div><div className="mt-4 space-y-3">{!upcomingEvents.length && <p className="text-sm text-zinc-500">No upcoming tournaments.</p>}{upcomingEvents.slice(0, 4).map((event) => <button key={event.id} onClick={() => setSelectedId(event.id)} className="w-full border-l-2 role-primary-border pl-3 text-left"><p className="text-xs font-bold text-zinc-800">{event.name}</p><p className="mt-0.5 text-[10px] text-zinc-400">{eventDate(event).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {event.venue}</p></button>)}</div></section>
          {operations && <section className="rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="flex items-center gap-2 font-semibold text-zinc-900"><AlertTriangle className="size-4 text-amber-700" />Conflict detection</h2>
            <p className="mt-2 text-sm text-zinc-600">{[...conflicts.values()].filter((reasons) => reasons.length > 0).length} tournaments require review.</p>
            <p className="mt-1 text-xs text-zinc-500">Checks overlapping tournaments for shared venues, officials, and equipment. When hours are missing, checks use the date range.</p>
          </section>}
        </aside>
      </div>

      {selected && <EventDetails event={selected} operations={operations} guest={guest} athleteRows={athlete ? personalSchedules.get(selected.id) ?? [] : undefined}
        conflicts={conflicts.get(selected.id) ?? []} schedule={published[selected.id]}
        onClose={() => setSelectedId(undefined)}
        onTournament={onTournament && (() => onTournament(selected.id))}
        onRegister={onRegister && selected.status === "Registration Open" ? () => onRegister(selected.id) : undefined}
        onSchedule={onSchedule && (() => onSchedule(selected.id))} />}
    </div>
  );
}

export function EventCalendarPreview({
  onOpen, onDay, onEvent,
}: {
  onOpen: () => void;
  onDay?: (date: string) => void;
  onEvent?: (id: string) => void;
}) {
  const { tournaments } = useTournamentCatalog();
  const previewDate = calendarStart(tournaments);
  const year = previewDate.getFullYear();
  const month = previewDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const mondayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const nextEvents = upcomingTournaments(tournaments, dateKey(new Date())).slice(0, 3);

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="role-primary-text size-5" />
          <div>
            <h2 className="font-bold text-zinc-900">Event Calendar</h2>
            <p className="text-xs text-zinc-400">{previewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
          </div>
        </div>
        <button type="button" onClick={onOpen} className="role-primary-text flex items-center gap-1 text-xs font-semibold">
          Full calendar <ChevronRight className="size-3.5" />
        </button>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
        <div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span key={`${day}-${index}`} className="pb-1.5 text-[10px] font-bold uppercase text-zinc-400">{day}</span>)}
            {Array.from({ length: mondayOffset }).map((_, index) => <span key={`empty-${index}`} />)}
            {Array.from({ length: daysInMonth }, (_, index) => index + 1).map((day) => {
              const count = tournaments.filter((event) => occursOn(event, dateKey(new Date(year, month, day)))).length;
              return <button key={day} type="button" onClick={() => onDay ? onDay(dateKey(new Date(year, month, day))) : onOpen()} className={`relative mx-auto flex size-8 items-center justify-center rounded-lg text-xs font-medium ${count ? "role-primary-soft role-primary-text font-bold" : "text-zinc-500 hover:bg-zinc-50"}`}>{day}{count > 0 && <span className="role-primary-bg absolute bottom-0.5 flex size-3 items-center justify-center rounded-full text-[7px] font-bold text-white">{count}</span>}</button>;
            })}
          </div>
        </div>
        <div className="border-t border-gray-100 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <h3 className="text-xs font-bold uppercase tracking-wide text-zinc-400">Upcoming competitions</h3>
          <div className="mt-3 space-y-3">
            {!nextEvents.length && <p className="text-sm text-zinc-500">No upcoming tournaments.</p>}{nextEvents.map((event) => <button key={event.id} type="button" onClick={() => onEvent ? onEvent(event.id) : onOpen()} className="flex w-full items-start gap-3 text-left"><span className={`mt-1.5 size-2 shrink-0 rounded-full ${statusStyles[event.status]} border`} /><span className="min-w-0"><span className="block truncate text-xs font-bold text-zinc-800">{event.name}</span><span className="mt-0.5 block text-[10px] text-zinc-400">{eventDate(event).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {event.venue}</span></span></button>)}
          </div>
        </div>
      </div>
    </section>
  );
}

function EmptyCalendar({ text }: { text: string }) {
  return <div className="py-16 text-center"><CalendarDays className="mx-auto size-8 text-zinc-300" /><p className="mt-3 text-sm font-semibold text-zinc-700">{text}</p></div>;
}

function EventDetails({ event, operations, guest, athleteRows, conflicts, schedule, onClose, onTournament, onSchedule, onRegister }: {
  event: Tournament;
  operations: boolean;
  guest?: boolean;
  athleteRows?: ReturnType<typeof publishedAthleteSchedule>;
  conflicts: string[];
  schedule?: PublishedSchedule;
  onClose: () => void;
  onTournament?: () => void;
  onSchedule?: () => void;
  onRegister?: () => void;
}) {
  const officials = assignmentNames(event.assignedOfficials);
  const resources = assignmentNames(event.assignedResources);
  const fields = [
    ["Dates", tournamentDates(event)],
    ["Daily hours (PHT)", eventTime(event)],
    ...(registrationPeriod(event) ? [["Registration", registrationPeriod(event)]] : []),
    ["Venue", event.venue],
    ["Divisions", String(event.divisions.length)],
    ...(guest ? [["Event types", [...new Set(event.divisions.map(division => division.event))].join(", ") || "To be announced"], ["Registered athletes", String(event.athletes)]] : []),
  ];
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogTitle>{event.name}</DialogTitle>
        <DialogDescription>Tournament details</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={event.status} />
          {conflicts.length > 0 && <StatusBadge status="Scheduling conflict" />}
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          {fields.map(([label, value]) => <div className="rounded-lg bg-gray-50 p-3" key={label}>
            <dt className="text-xs text-zinc-500">{label}</dt>
            <dd className="mt-1 text-sm font-medium text-zinc-800">{value}</dd>
          </div>)}
        </dl>
        {operations && <div className="space-y-2 text-sm text-zinc-700">
          <p>Organizing official: {event.organizer}</p>
          <p>Assigned officials: {officials.join(", ") || "Unassigned"}</p>
          <p>Assigned resources: {resources.join(", ") || "Unassigned"}</p>
          {conflicts.length > 0 && <ul className="list-disc space-y-1 rounded-lg bg-amber-50 py-3 pl-7 pr-3 text-amber-800">
            {conflicts.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>}
        </div>}
        {athleteRows ? <section className="rounded-xl border border-zinc-200 p-4">
          <h3 className="font-semibold text-zinc-900">My schedule and bracket progression</h3>
          {athleteRows.length ? <Paginated count={athleteRows.length}>{(start, end) => (
            <ul className="mt-2 divide-y divide-zinc-100">
              {athleteRows.slice(start, end).map(row => (
                <li key={row.id} className="space-y-1 py-3 text-sm">
                  <p className="font-medium">{row.division} · {row.round} · {row.id}</p>
                  <p>{row.competitors}</p>
                  <p className="text-zinc-600">{row.date} at {formatTime(row.start)} · Area {row.area}</p>
                  {!row.confirmed && <p className="text-xs font-medium text-amber-800">Possible later round · depends on earlier results</p>}
                </li>
              ))}
            </ul>
          )}</Paginated> : <p className="mt-2 text-sm text-zinc-600">{schedule?.activities.length
            ? "No published activities are linked to your athlete record for this event."
            : "The match schedule has not been published yet."}</p>}
        </section> : <>
        <p className="text-sm text-zinc-600">{schedule?.activities.length
          ? `${schedule.activities.length} activities in the published match schedule.`
          : "Match schedule awaiting publication."}</p>
        {!onSchedule && schedule?.activities.length ? (
          <details className="rounded-lg border border-gray-200 p-3 text-sm">
            <summary className="cursor-pointer font-medium">Published match schedule</summary>
            <Paginated count={schedule.activities.length}>{(start, end) => (
              <ul className="mt-2 divide-y divide-gray-100">
                {schedule.activities.slice(start, end).map((row) => (
                  <li key={row.id} className="py-2">
                    <p className="font-medium">{row.competitors}</p>
                    <p className="text-xs text-zinc-500">{row.date} at {formatTime(row.start)}, Area {row.area}</p>
                  </li>
                ))}
              </ul>
            )}</Paginated>
          </details>
        ) : null}
        </>}
        {(onTournament || onSchedule || onRegister) && <div className="flex flex-wrap gap-2">
          {onTournament && <button className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium"
            onClick={onTournament}>{operations ? "Open Tournament Management" : "Tournament details"}</button>}
          {onRegister && <button className="rounded-lg role-primary-bg px-3 py-2 text-sm font-medium text-white"
            onClick={onRegister}>Register an athlete</button>}
          {onSchedule && (operations || (schedule?.activities.length && (!guest || event.status !== "Cancelled"))) ? <button className="rounded-lg role-primary-bg px-3 py-2 text-sm font-medium text-white"
            onClick={onSchedule}>{guest ? "View brackets & schedules" : "Open Match Schedule"}</button> : null}
        </div>}
      </DialogContent>
    </Dialog>
  );
}
