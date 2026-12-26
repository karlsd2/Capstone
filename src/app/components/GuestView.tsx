import { PublishedRankings } from "./RankingBoard";
import { Paginated } from "./Paginated";
import { publishedCompetitionSchedules, readPublishedResults } from "../lib/publishedResults";
import { athleteStandings, readPublishedRankings } from "../lib/publishedRankings";
import { useTournamentCatalog } from "../lib/tournamentCatalog";
import { dateKey } from "../lib/tournamentCalendar";
import { registrationPeriod } from "../lib/tournamentTiming";
import { tournamentDates } from "./TournamentDialog";
import { formatTime, publishedScheduleKey, readScheduleData, type PublishedSchedule } from "../lib/matchSchedule";
import { coachingStaff, type Team } from "../lib/teams";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import { StaffList } from "./CoachingStaff";
import { useEffect, useState } from "react";
import {
  Trophy, Calendar, BarChart2, Users, Menu, X, ChevronRight,
  ChevronDown,
  Search, MapPin, Clock, ArrowRight, LogIn,
  UserPlus, Megaphone, ShieldCheck, Medal, BriefcaseBusiness,
} from "lucide-react";
import { readCoachSettings } from "../lib/coachSettings";
import { readAthletePreferences } from "../lib/athleteSettings";
import { rosterForTeam } from "../lib/rosters";
import { EventCalendar, EventCalendarPreview } from "./EventCalendar";
import { CoachApplicationPortal } from "./CoachApplicationPortal";
import { Brand, Logo, systemName } from "./Brand";
import { legalDocuments } from "./Legal";
import { UserGuide } from "./UserGuide";

// ─── Types ────────────────────────────────────────────────────────────────────

type GuestPage = "home" | "tournaments" | "event-calendar" | "schedule" | "results" | "rankings" | "teams" | "athletes" | "announcements" | "coach-apply" | "coach-status";

interface GuestViewProps {
  teams: Team[];
  onLogin: () => void;
  onAthleteRegister: () => void;
}

// ─── Shared UI ────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    "Registration Open": "bg-emerald-100 text-emerald-700 border border-emerald-200",
    "Registration Closed": "bg-amber-100 text-amber-700 border border-amber-200",
    Upcoming: "bg-blue-100 text-blue-700 border border-blue-200",
    Ongoing: "bg-purple-100 text-purple-700 border border-purple-200",
    Completed: "bg-zinc-100 text-zinc-500 border border-zinc-200",
    Live: "bg-red-100 text-red-700 border border-red-200",
    Results: "bg-indigo-100 text-indigo-700 border border-indigo-200",
    "Rules Update": "bg-amber-100 text-amber-700 border border-amber-200",
    "Registration": "bg-emerald-100 text-emerald-700 border border-emerald-200",
    "Tournament Info": "bg-blue-100 text-blue-700 border border-blue-200",
    "Promotions": "bg-purple-100 text-purple-700 border border-purple-200",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${map[status] ?? "bg-zinc-100 text-zinc-500"}`}>
      {status}
    </span>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────

const navLinks: { id: GuestPage; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "tournaments", label: "Tournaments" },
  { id: "event-calendar", label: "Event Calendar" },
  { id: "schedule", label: "Brackets & Schedules" },
  { id: "results", label: "Results" },
  { id: "rankings", label: "Rankings" },
  { id: "teams", label: "Teams" },
  { id: "athletes", label: "Athletes" },
  { id: "announcements", label: "Announcements" },
];

function Header({
  page, setPage, onLogin, onAthleteRegister, mobileOpen, setMobileOpen,
}: {
  page: GuestPage;
  setPage: (p: GuestPage) => void;
  onLogin: () => void;
  onAthleteRegister: () => void;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur-xl">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex h-[72px] items-center gap-5">
          <button
            onClick={() => { setPage("home"); setMobileOpen(false); }}
            className="flex shrink-0 items-center"
            aria-label="TaekFlow home"
          >
            <Brand subtitle="Competition Portal" />
          </button>

          <div className="ml-auto hidden shrink-0 items-center gap-2 md:flex">
            {!page.startsWith("coach-") && <UserGuide audience="guest" />}
            <button
              onClick={() => setPage("coach-apply")}
              className="hidden items-center gap-1.5 px-3 py-2 text-xs font-bold text-zinc-700 transition-colors hover:text-green-700 lg:flex"
            >
              <BriefcaseBusiness className="size-3.5" />
              Apply as coach
            </button>
            <button
              onClick={onLogin}
              className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2.5 text-xs font-semibold text-zinc-800 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-800"
            >
              <LogIn aria-hidden="true" className="size-4" />
              Sign in
            </button>
            <button
              onClick={onAthleteRegister}
              className="flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-red-800"
            >
              <UserPlus aria-hidden="true" className="size-4" />
              Create athlete account
            </button>
          </div>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileOpen}
            className="ml-auto rounded-lg p-2 text-slate-700 transition-colors hover:bg-slate-100 md:ml-0 lg:hidden"
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
        <nav aria-label="Public pages" className="hidden flex-wrap gap-x-1 border-t border-slate-100 lg:flex">
          {navLinks.map((link) => (
            <button key={link.id} onClick={() => setPage(link.id)}
              aria-current={page === link.id ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition-colors ${
                page === link.id ? "border-red-700 text-red-800" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-950"
              }`}>
              {link.label}
            </button>
          ))}
        </nav>
      </div>

      {mobileOpen && (
        <div className="max-h-[calc(100dvh-104px)] overflow-y-auto border-t border-slate-200 bg-white pb-5 lg:hidden">
          <nav aria-label="Public pages" className="grid grid-cols-2 gap-1 px-4 pt-4 sm:px-6">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => { setPage(link.id); setMobileOpen(false); }}
                aria-current={page === link.id ? "page" : undefined}
                className={`w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                  page === link.id ? "bg-red-50 text-red-800" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {link.label}
              </button>
            ))}
            <div className="col-span-2 mt-3 flex gap-2 border-t border-stone-200 pt-4">
              {!page.startsWith("coach-") && <UserGuide audience="guest" />}
              <button
                onClick={() => { setPage("coach-apply"); setMobileOpen(false); }}
                className="w-full rounded-lg border border-green-200 bg-green-50 py-2.5 text-sm font-semibold text-green-800"
              >
                Coach application
              </button>
            </div>
            <div className="col-span-2 mt-2 grid gap-2 md:hidden">
              <button onClick={() => { onLogin(); setMobileOpen(false); }}
                className="flex items-center justify-center gap-2 rounded-lg border border-zinc-200 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-red-50">
                <LogIn aria-hidden="true" className="size-4" /> Sign in
              </button>
              <button onClick={() => { onAthleteRegister(); setMobileOpen(false); }}
                className="flex items-center justify-center gap-2 rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white hover:bg-red-800">
                <UserPlus aria-hidden="true" className="size-4" /> Create athlete account
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function Footer({ setPage }: { setPage: (p: GuestPage) => void }) {
  return (
    <footer className="border-t border-slate-800 bg-slate-950">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          <div className="col-span-2 md:col-span-2">
            <div className="mb-5">
              <Brand inverse subtitle="Competition Portal" />
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-zinc-400">
              The public record for regional tournaments, live schedules, verified results, and athlete standings across Bicol.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <ShieldCheck className="size-4" /> Official Region V competition data
            </div>
          </div>

          <div>
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Competition</p>
            <div className="space-y-2.5">
              {(["tournaments", "schedule", "results"] as GuestPage[]).map((p) => (
                <button key={p} onClick={() => setPage(p)} className="block text-sm capitalize text-zinc-400 transition-colors hover:text-white">
                  {p === "schedule" ? "Brackets & Schedules" : p.charAt(0).toUpperCase() + p.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Community</p>
            <div className="space-y-2.5">
              {(["rankings", "teams", "athletes"] as GuestPage[]).map((p) => (
                <button key={p} onClick={() => setPage(p)} className="block text-sm capitalize text-zinc-400 transition-colors hover:text-white">
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Information</p>
            <div className="space-y-2.5">
              <button onClick={() => setPage("announcements")} className="block text-sm text-zinc-400 transition-colors hover:text-white">Announcements</button>
              <button onClick={() => setPage("event-calendar")} className="block text-sm text-zinc-400 transition-colors hover:text-white">Event calendar</button>
              {legalDocuments.map(doc => <a key={doc.id} href={`?legal=${doc.id}`} target="_blank" rel="noopener"
                className="block text-sm text-zinc-400 transition-colors hover:text-white">
                {doc.title}<span className="sr-only"> (opens in a new tab)</span>
              </a>)}
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-zinc-800 pt-6 sm:flex-row">
          <p className="text-xs text-zinc-400">
            © 2026 {systemName}. Taekwondo Registration &amp; Tournament Management System.
          </p>
          <p className="text-xs text-zinc-700">Regional competition. One public record.</p>
        </div>
      </div>
    </footer>
  );
}

// ─── HOME PAGE ────────────────────────────────────────────────────────────────

function HomePage({ openDate, teams, setPage, onAthleteLogin, onAthleteRegister, openTournament, openUpdate }: {
  teams: Team[];
  openDate: (page: "schedule" | "event-calendar", date: string, tournamentId?: string) => void;
  openUpdate: (update: CompetitionUpdate) => void;
  openTournament: (page: "event-calendar" | "schedule", id: string) => void;
  setPage: (p: GuestPage) => void;
  onAthleteLogin: () => void;
  onAthleteRegister: () => void;
}) {
  const { tournaments } = useTournamentCatalog();
  const publishedSchedules = publishedCompetitionSchedules();
  const [matchDateFilter, setMatchDateFilter] = useState("auto");
  const [matchAreaFilter, setMatchAreaFilter] = useState("All areas");
  const [matchEventFilter, setMatchEventFilter] = useState("All events");
  const [matchStatusFilter, setMatchStatusFilter] = useState("All statuses");
  const seasonYear = [...new Set(tournaments.map(event => event.date.slice(0, 4)))].sort().join(" / ");
  const published = readPublishedRankings();
  const standings = published ? athleteStandings(published) : [];
  const firstDivision = standings[0];
  const topRankings = standings.filter((row) => row.division === firstDivision?.division &&
    row.discipline === firstDivision?.discipline);
  const results = readPublishedResults();
  const recorded = new Set(Object.entries(results).flatMap(([id, book]) =>
    book.outcomes.map(row => id + "/" + row.activity)));
  const publishedRows = Object.entries(publishedSchedules)
    .flatMap(([tournamentId, schedule]) => {
      const tournament = tournaments.find(item => item.id === tournamentId)?.name ?? schedule.tournament;
      return schedule.activities.map(row => ({ tournamentId, tournament, row }));
    })
    .sort((a, b) => a.row.date.localeCompare(b.row.date) || a.row.start - b.row.start || a.row.area - b.row.area);
  const now = new Date();
  const today = dateKey(now);
  const displayDate = publishedRows.find(item => item.row.date >= today)?.row.date ?? publishedRows.at(-1)?.row.date;
  const selectedDate = matchDateFilter === "auto" ? displayDate : matchDateFilter;
  const displayRows = publishedRows.filter(item => item.row.date === selectedDate);
  const todaysMatches = displayRows.map(({ tournamentId, tournament, row }) => {
    const competitors = row.competitors.split(" vs ");
    return {
      id: `${tournamentId}-${row.id}`,
      time: formatTime(row.start),
      ring: `Area ${row.area}`,
      event: row.event,
      division: row.division,
      athleteA: competitors[0] ?? row.competitors,
      athleteB: competitors[1] ?? "",
      status: recorded.has(tournamentId + "/" + row.id)
        ? "Completed"
        : row.date < today ? "Awaiting results" : "Upcoming",
      tournament,
    };
  });
  const matchDates = [...new Set(publishedRows.map(item => item.row.date))];
  const matchAreas = [...new Set(displayRows.map(item => `Area ${item.row.area}`))];
  const filteredMatches = todaysMatches.filter((match) =>
    (matchAreaFilter === "All areas" || match.ring === matchAreaFilter) &&
    (matchEventFilter === "All events" || match.event === matchEventFilter) &&
    (matchStatusFilter === "All statuses" || match.status === matchStatusFilter),
  );
  const homeMatches = filteredMatches.slice(0, 10);
  const nextMatchId = filteredMatches.find((match) => match.status === "Upcoming")?.id;
  const openFullSchedule = () => {
    if (!selectedDate) return setPage("schedule");
    const ids = [...new Set(displayRows.map(item => item.tournamentId))];
    openDate("schedule", selectedDate, ids.length === 1 ? ids[0] : undefined);
  };
  const displayTournament = [...new Set(displayRows.map(item => item.tournament))].join(" / ");
  const publications = publishedCompetitionUpdates();

  return (
    <div>
      <section className="border-b border-slate-200 bg-linear-to-br from-white via-white to-red-50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
          <div className="flex items-center justify-between gap-6">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-red-800">Taekwondo · Region V</p>
              <h1 className="text-5xl font-black italic leading-tight tracking-tight text-[#001d46] sm:text-6xl xl:text-7xl">
                Taek<span className="text-[#d60925]">Flow</span>
              </h1>

              <p className="mb-7 mt-4 max-w-md text-base leading-relaxed text-slate-600 sm:text-lg">
                Find upcoming tournaments, check match schedules, and follow results and rankings across Bicol.
              </p>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => setPage("tournaments")}
                  className="flex items-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-800"
                >
                  Explore tournaments <ArrowRight className="size-4" />
                </button>
                <button
                  onClick={() => setPage("schedule")}
                  className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100"
                >
                  <Calendar className="size-4" /> Match schedule
                </button>
              </div>
            </div>
            <Logo decorative className="hidden h-auto w-2/5 max-w-md md:block" />
          </div>
        </div>
      </section>

      <section className="border-y border-stone-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 divide-x divide-stone-200 md:grid-cols-4">
            {[
              { label: "Rostered athletes", value: teams.reduce((sum, team) => sum + team.athletes, 0), icon: Users },
              { label: "Teams", value: teams.length, icon: ShieldCheck },
              { label: "Tournaments", value: tournaments.length, icon: Trophy },
              { label: "Published results", value: recorded.size, icon: BarChart2 },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="flex items-center gap-3 px-3 py-5 sm:px-6">
                  <Icon className="hidden size-5 text-red-600 sm:block" />
                  <div>
                    <p className="text-xl font-black tracking-tight text-zinc-950">{s.value}</p>
                    <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-500 sm:text-[10px]">{s.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EventCalendarPreview onOpen={() => setPage("event-calendar")}
            onDay={date => openDate("event-calendar", date)}
            onEvent={id => openTournament("event-calendar", id)} />
        </div>
      </section>

      {/* Upcoming Tournaments */}
      <section className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-red-600">Season {seasonYear}</p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">On the calendar</h2>
            </div>
            <button
              onClick={() => setPage("tournaments")}
              className="hidden sm:flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700 font-medium transition-colors"
            >
              View All <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {tournaments.slice(0, 4).map((t) => {
              const hasPublishedSchedule = Boolean(publishedSchedules[t.id]?.activities.length);
              return (
              <div
                key={t.id}
                className={`group relative flex flex-col overflow-hidden border bg-white p-5 transition-all hover:-translate-y-1 hover:shadow-xl ${
                  t.status === "Registration Open" ? "border-emerald-300" : "border-stone-200"
                }`}
              >
                <div className={`absolute inset-x-0 top-0 h-1 ${t.status === "Registration Open" ? "bg-emerald-500" : t.status === "Completed" ? "bg-zinc-300" : "bg-red-600"}`} />
                {/* Status + type tags */}
                <div className="flex items-start justify-between mb-4">
                  <StatusBadge status={t.status} />
                </div>

                {/* Icon */}
                <div className={`mb-3 flex size-10 items-center justify-center ${t.status === "Registration Open" ? "bg-emerald-50" : t.status === "Completed" ? "bg-zinc-100" : "bg-red-50"}`}>
                  <Trophy className={`w-5 h-5 ${t.status === "Registration Open" ? "text-emerald-600" : t.status === "Completed" ? "text-zinc-400" : "text-red-600"}`} />
                </div>

                <h3 className="font-bold text-zinc-900 text-sm mb-1 leading-snug">{t.name}</h3>

                <div className="space-y-1.5 mt-2 flex-1">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    {tournamentDates(t)}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {t.venue}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    {t.athletes} registered athletes · {t.divisions.length} divisions
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 my-3">
                  {[...new Set(t.divisions.map((division) => division.event))].map((type) => (
                    <span key={type} className="px-2 py-0.5 bg-zinc-100 text-zinc-600 rounded text-xs font-medium">{type}</span>
                  ))}
                </div>

                <div className="flex gap-2 mt-auto pt-3 border-t border-gray-100">
                  <button onClick={() => openTournament("event-calendar", t.id)} className="flex-1 bg-zinc-950 py-2 text-xs font-bold text-white transition-colors hover:bg-red-600">
                    View Tournament
                  </button>
                  <button
                    onClick={() => hasPublishedSchedule && openTournament("schedule", t.id)}
                    disabled={!hasPublishedSchedule}
                    className={`flex-1 border border-stone-200 py-2 text-xs font-bold transition-colors ${hasPublishedSchedule ? "text-zinc-700 hover:bg-stone-100" : "cursor-not-allowed text-zinc-400"}`}
                  >
                    {hasPublishedSchedule ? "Schedule" : "Schedule pending"}
                  </button>
                </div>
              </div>
              );
            })}
          </div>

          <button
            onClick={() => setPage("tournaments")}
            className="sm:hidden mt-6 w-full py-3 border border-gray-200 text-zinc-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
          >
            View All Tournaments <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <div className="h-6 border-y border-slate-100 bg-slate-50" aria-hidden="true" />

      {/* Today's Matches */}
      <section className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-red-500">
                Published schedule
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold tracking-normal text-slate-500">Philippine Time (PHT)</span>
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Matches on the mat</h2>
              <p className="mt-2 text-sm text-slate-600">{displayTournament && `${displayTournament} · `}{selectedDate ?? "No published date"}</p>
            </div>
            <button
              onClick={openFullSchedule}
              className="hidden items-center gap-1.5 text-sm font-bold text-red-700 transition-colors hover:text-red-800 sm:flex"
            >
              View full schedule <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-slate-600">
              Date
              <div className="relative mt-1.5">
                <select value={matchDateFilter} onChange={(event) => { setMatchDateFilter(event.target.value); setMatchAreaFilter("All areas"); }} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-10 text-sm font-medium text-slate-800 outline-none transition focus:border-red-300 focus:ring-2 focus:ring-red-100" aria-label="Filter matches by date">
                  <option value="auto">Next published day{displayDate ? ` (${displayDate})` : ""}</option>
                  {matchDates.map((date) => <option key={date} value={date}>{date}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              </div>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Area
              <div className="relative mt-1.5">
                <select value={matchAreaFilter} onChange={(event) => setMatchAreaFilter(event.target.value)} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-10 text-sm font-medium text-slate-800 outline-none transition focus:border-red-300 focus:ring-2 focus:ring-red-100" aria-label="Filter matches by area">
                  <option>All areas</option>
                  {matchAreas.map((area) => <option key={area}>{area}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              </div>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Event
              <div className="relative mt-1.5">
                <select value={matchEventFilter} onChange={(event) => setMatchEventFilter(event.target.value)} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-10 text-sm font-medium text-slate-800 outline-none transition focus:border-red-300 focus:ring-2 focus:ring-red-100" aria-label="Filter matches by event">
                  <option>All events</option>
                  <option>Kyorugi</option>
                  <option>Poomsae</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              </div>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Status
              <div className="relative mt-1.5">
                <select value={matchStatusFilter} onChange={(event) => setMatchStatusFilter(event.target.value)} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-10 text-sm font-medium text-slate-800 outline-none transition focus:border-red-300 focus:ring-2 focus:ring-red-100" aria-label="Filter matches by status">
                  <option>All statuses</option>
                  <option>Upcoming</option>
                  <option>Awaiting results</option>
                  <option>Completed</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              </div>
            </label>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {/* Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Time</th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Ring</th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Division</th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Athletes</th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {homeMatches.length ? homeMatches.map((m) => (
                      <tr
                        key={m.id}
                        className={`border-b border-gray-50 transition-colors ${m.id === nextMatchId ? "bg-blue-50/50" : "hover:bg-gray-50"}`}
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-gray-700">
                              {m.time}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-gray-500 text-sm">{m.ring}</td>
                        <td className="px-5 py-4 text-gray-700 text-sm">{m.division}</td>
                        <td className="px-5 py-4">
                          <span className="font-medium text-sm text-gray-900">{m.athleteA}</span>
                          {m.athleteB && <><span className="text-gray-400 text-xs mx-2">vs</span><span className="font-medium text-sm text-gray-900">{m.athleteB}</span></>}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {m.id === nextMatchId && m.status === "Upcoming" && <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">Next</span>}
                            <StatusBadge status={m.status} />
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-500">No published matches match these filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="sm:hidden divide-y divide-gray-100">
                {homeMatches.length ? homeMatches.map((m) => (
                  <div
                    key={m.id}
                    className={`p-4 ${m.id === nextMatchId ? "bg-blue-50/50" : ""}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-gray-700">{m.time}</span>
                        <span className="text-gray-400 text-xs">· {m.ring}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {m.id === nextMatchId && m.status === "Upcoming" && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">Next</span>}
                        <StatusBadge status={m.status} />
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 mb-1">{m.division}</p>
                    <p className="text-sm font-medium text-gray-900">{m.athleteA}{m.athleteB && <><span className="text-gray-400 font-normal"> vs </span>{m.athleteB}</>}</p>
                  </div>
                )) : <p className="px-4 py-12 text-center text-sm text-slate-500">No published matches match these filters.</p>}
              </div>

              <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between">
                <p className="text-xs text-gray-400">
                  {filteredMatches.length > homeMatches.length ? `Showing ${homeMatches.length} of ${filteredMatches.length} published matches` : `${filteredMatches.length} published matches`}
                </p>
                <button
                  onClick={openFullSchedule}
                  className="flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700 font-medium transition-colors"
                >
                  View full schedule <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
        </div>
      </section>

      {/* Rankings Preview */}
      <section className="border-t border-slate-100 bg-slate-50 py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Rankings table */}
            <div className="lg:col-span-2">
              <div className="flex items-end justify-between mb-6">
                <div>
                  <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-red-600">Published standings</p>
                  <h2 className="text-3xl font-bold tracking-tight text-slate-950">Athlete rankings</h2>
                  {firstDivision && <p className="mt-1 text-sm text-zinc-600">{firstDivision.division}</p>}
                </div>
                <button
                  onClick={() => setPage("rankings")}
                  className="flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700 font-medium"
                >
                  Full Rankings <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-hidden border border-stone-200 bg-white">
                {!topRankings.length && <p className="p-5 text-sm text-zinc-600">No athlete rankings published yet.</p>}
                {topRankings.slice(0, 5).map((r, i) => (
                  <div
                    key={r.rank}
                    className={`flex items-center gap-4 px-5 py-4 ${i < 4 ? "border-b border-gray-100" : ""} hover:bg-gray-50 transition-colors`}
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-gray-100 text-sm font-black text-gray-600">
                      {r.rank}
                    </div>
                    <div className="w-9 h-9 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-700 text-xs font-bold shrink-0">
                      {r.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-zinc-900 text-sm truncate">{r.name}</p>
                      <p className="text-zinc-400 text-xs truncate">{r.team}</p>
                      <p className="text-zinc-400 text-xs truncate">{r.division}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-zinc-900">{r.points}</p>
                      <p className="text-zinc-400 text-xs">points</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Medal Tally mini */}
            <div>
              <div className="flex items-end justify-between mb-6">
                <div>
                  <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-red-600">Team performance</p>
                  <h2 className="text-3xl font-bold tracking-tight text-slate-950">Medal tally</h2>
                </div>
              </div>

              <div className="overflow-hidden border border-stone-200 bg-white">
                {!published?.teams.length && <p className="p-5 text-sm text-zinc-600">No team rankings published yet.</p>}
                {(published?.teams ?? []).slice(0, 4).map((row, i) => (
                  <div key={row.rank} className={`flex items-center gap-3 px-4 py-3.5 ${i < 3 ? "border-b border-gray-100" : ""}`}>
                    <span className="text-gray-500 text-sm font-semibold w-4 shrink-0">{row.rank}</span>
                    <p className="flex-1 text-sm font-medium text-zinc-800 truncate">{row.team}</p>
                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <span className="flex items-center gap-0.5 font-bold text-yellow-600"><Medal className="size-3" />{row.gold}</span>
                      <span className="font-bold text-zinc-400">S {row.silver}</span>
                      <span className="font-bold text-orange-500">B {row.bronze}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Announcements mini */}
              <div className="mt-6">
                <div className="flex items-end justify-between mb-4">
                  <h3 className="font-bold text-zinc-900">Latest Publications</h3>
                  <button onClick={() => setPage("announcements")} className="text-xs text-red-600 hover:text-red-700 font-medium">View all</button>
                </div>
                <div className="space-y-3">
                  {publications.length === 0 && <p className="text-sm text-zinc-600">No competition updates published yet.</p>}
                  {publications.slice(0, 3).map((a) => (
                    <button key={a.id} type="button" onClick={() => openUpdate(a)} className="flex w-full gap-3 rounded-lg text-left hover:bg-zinc-50">
                      <div className="w-8 h-8 bg-red-50 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                        <Megaphone className="w-3.5 h-3.5 text-red-500" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-zinc-800 leading-snug">{a.title}</p>
                        <p className="mt-0.5 text-xs text-zinc-600">{new Date(a.date).toLocaleDateString("en-PH", { dateStyle: "medium" })}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="bg-red-800 py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-4">
          <div className="text-center">
            <p className="mb-3 text-[10px] font-black uppercase tracking-[0.22em] text-red-100">Join the Region V community</p>
            <h2 className="mb-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">Choose how you participate</h2>
            <p className="mx-auto mb-8 max-w-2xl text-red-100">Athletes can create an account immediately. A tournament official must review and approve coach applications before coaches can manage a team.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <span className="flex size-10 items-center justify-center bg-red-50 text-red-600"><UserPlus className="size-5" /></span>
              <h3 className="mt-4 text-xl font-black text-zinc-950">Athlete registration</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">Your athlete account is ready after sign-up. To join a team, send a separate request for the coach to review.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button onClick={onAthleteRegister} className="rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800">Create athlete account</button>
                <button onClick={onAthleteLogin} className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-red-50">Athlete sign in</button>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-950 p-6 text-white shadow-sm">
              <span className="flex size-10 items-center justify-center bg-green-700 text-white"><BriefcaseBusiness className="size-5" /></span>
              <h3 className="mt-4 text-xl font-black">Coach application</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">Submit your coaching credentials and team affiliation for review by a tournament official.</p>
              <div className="mt-5 flex gap-2"><button onClick={() => setPage("coach-apply")} className="bg-green-700 px-4 py-2.5 text-sm font-bold text-white">Apply as a coach</button><button onClick={() => setPage("coach-status")} className="border border-zinc-700 px-4 py-2.5 text-sm font-bold text-zinc-300">Check status</button></div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// ─── TOURNAMENTS PAGE ─────────────────────────────────────────────────────────

function TournamentsPage({ openTournament }: {
  openTournament: (page: "event-calendar" | "schedule", id: string) => void;
}) {
  const { tournaments } = useTournamentCatalog();
  const years = [...new Set(tournaments.map(event => event.date.slice(0, 4)))].sort().reverse();
  const publishedSchedules = publishedCompetitionSchedules();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const statuses = ["Registration Open", "Upcoming", "Registration Closed", "Ongoing", "Completed", "Cancelled"];
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = tournaments.filter(t =>
    (!statusFilter || t.status === statusFilter) &&
    (!yearFilter || t.date.startsWith(yearFilter)) &&
    (!eventFilter || t.divisions.some(division => division.event === eventFilter)) &&
    terms.every(term => `${t.name} ${t.venue} ${t.divisions.map(division => division.event).join(" ")}`.toLowerCase().includes(term))
  ).sort((a, b) => {
    const archived = (status: string) => status === "Completed" || status === "Cancelled";
    const aArchived = archived(a.status), bArchived = archived(b.status);
    if (aArchived !== bArchived) return Number(aArchived) - Number(bArchived);
    return aArchived ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
  });
  const hasFilters = search || statusFilter || eventFilter || yearFilter;
  function clearFilters() {
    setSearch(""); setStatusFilter(""); setEventFilter(""); setYearFilter("");
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-red-600 text-xs font-semibold uppercase tracking-widest mb-1">Region V competitions</p>
        <h1 className="text-3xl font-bold text-zinc-900">Tournaments</h1>
        <p className="text-zinc-500 mt-1">Find tournaments, registration dates, venues, and published competition schedules.</p>
      </div>

      <section aria-label="Tournament filters" className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.3fr_1fr_1fr]">
          <label className="block min-w-0 text-xs font-semibold text-slate-600">
            Search tournaments
            <span className="relative mt-1.5 block">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Tournament name or venue…"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-normal focus:outline-red-600" />
            </span>
          </label>
          <ResultsFilterField label="Status" value={statusFilter} onChange={setStatusFilter} options={statuses} placeholder="All statuses" />
          <ResultsFilterField label="Event type" value={eventFilter} onChange={setEventFilter} options={["Kyorugi", "Poomsae"]} placeholder="All events" />
          <ResultsFilterField label="Year" value={yearFilter} onChange={setYearFilter} options={years} placeholder="All years" />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button type="button" onClick={() => setStatusFilter(statusFilter === "Registration Open" ? "" : "Registration Open")}
            aria-pressed={statusFilter === "Registration Open"}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${statusFilter === "Registration Open" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
            Registration open ({tournaments.filter(t => t.status === "Registration Open").length})
          </button>
          <button type="button" onClick={clearFilters} disabled={!hasFilters} className="text-sm font-semibold text-red-700 hover:underline disabled:text-slate-400 disabled:no-underline">Clear filters</button>
        </div>
      </section>
      <p role="status" className="mb-3 text-sm text-slate-600">{filtered.length} of {tournaments.length} tournaments</p>

      <Paginated count={filtered.length} filters={[search, statusFilter, eventFilter, yearFilter]}>{(start, end) => (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.slice(start, end).map((t) => {
            const hasSchedule = Boolean(publishedSchedules[t.id]?.activities.length);
            const period = registrationPeriod(t);
            return (
            <div key={t.id} className="flex min-w-0 flex-col rounded-2xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between mb-4">
                <div className="w-11 h-11 bg-zinc-100 rounded-xl flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-zinc-600" />
                </div>
                <StatusBadge status={t.status} />
              </div>
              <h3 className="mb-3 text-lg font-bold leading-snug text-zinc-900">{t.name}</h3>
              <div className="space-y-2 text-sm flex-1">
                <div className="flex items-center gap-2 text-zinc-500">
                  <Calendar className="w-4 h-4 shrink-0" />
                  {tournamentDates(t)}
                </div>
                <div className="flex items-center gap-2 text-zinc-500">
                  <MapPin className="w-4 h-4 shrink-0" />
                  {t.venue}
                </div>
                <div className="flex items-center gap-2 text-zinc-500">
                  <Users className="w-4 h-4 shrink-0" />
                  {t.athletes} registered athletes · {t.divisions.length} divisions
                </div>
              </div>
              <div className="flex flex-wrap gap-1 mt-4">
                {[...new Set(t.divisions.map((division) => division.event))].map((type) => (
                  <span key={type} className="px-2 py-0.5 bg-zinc-100 text-zinc-600 rounded text-xs font-medium">{type}</span>
                ))}
              </div>
              {period && <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                <p className="mb-1 font-semibold text-slate-800">Registration period</p>
                <p>{period}</p>
              </div>}
              <div className="flex gap-2 mt-5 pt-4 border-t border-gray-100">
                <button onClick={() => openTournament("event-calendar", t.id)} className="flex-1 rounded-lg bg-red-700 px-2 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-800">
                  View Details
                </button>
                <button disabled={!hasSchedule || t.status === "Cancelled"} onClick={() => openTournament("schedule", t.id)} className="flex-1 rounded-lg border border-gray-200 px-2 py-2.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-gray-50 disabled:cursor-default disabled:bg-slate-50 disabled:text-slate-400">
                  {t.status === "Cancelled" ? "Cancelled" : hasSchedule ? "View schedule" : "Schedule pending"}
                </button>
              </div>
            </div>
          ); })}
          {filtered.length === 0 && (
            <div className="col-span-full rounded-2xl border border-slate-200 bg-white py-16 text-center text-zinc-500">
              <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>{tournaments.length ? "No tournaments match your filters." : "No tournaments available yet."}</p>
              {hasFilters && <button type="button" onClick={clearFilters} className="mt-3 text-sm font-semibold text-red-700 hover:underline">Clear filters</button>}
            </div>
          )}
        </div>
      )}</Paginated>
    </div>
  );
}

// ─── SCHEDULE PAGE ────────────────────────────────────────────────────────────

type GuestBracketRow = { id: string; division: string; round: string; competitors: string };

function GuestKyorugiBracket({ rows, winners }: { rows: GuestBracketRow[]; winners: Map<string, string> }) {
  const divisions = new Map<string, GuestBracketRow[]>();
  for (const row of rows) {
    const list = divisions.get(row.division) ?? [];
    list.push(row);
    divisions.set(row.division, list);
  }
  const order = ["Round of 32", "Round of 16", "Quarterfinals", "Semifinals", "Final"];
  return <div className="space-y-5 border-b border-gray-100 p-4 sm:p-5">
    {[...divisions].map(([division, divisionRows]) => {
      const rounds = [...new Set(divisionRows.map(row => row.round))].sort((a, b) => {
        const ai = order.indexOf(a), bi = order.indexOf(b);
        const rank = (round: string, index: number) => {
          const size = Number(round.match(/Round of (\d+)/i)?.[1]);
          return size ? -size : index < 0 ? order.length : index;
        };
        return rank(a, ai) - rank(b, bi);
      });
      return <section key={division} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50">
        <h3 className="border-b border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-950">{resultDivisionDetails(division, "Kyorugi").label}</h3>
        <div className="overflow-x-auto p-4">
          <div className="grid gap-4" style={{ minWidth: rounds.length * 190, gridTemplateColumns: `repeat(${Math.max(rounds.length, 1)}, minmax(170px, 1fr))` }}>
            {rounds.map(round => <div key={round} className="flex flex-col gap-3">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">{round}</h4>
              <div className="flex flex-1 flex-col justify-around gap-3">
              {divisionRows.filter(row => row.round === round).map(row => {
                const competitors = row.competitors.split(/\s+vs\s+/i);
                return <article key={row.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                  <div className="flex justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">{row.id}{winners.has(row.id) && <span className="text-emerald-700">Completed</span>}</div>
                  {[competitors[0], competitors[1]].map((name, index) => <div key={index} className={`border-b border-slate-100 px-3 py-2 text-sm last:border-0 ${name && winners.get(row.id) === name ? "bg-emerald-50 font-semibold text-emerald-800" : "text-slate-800"}`}>{name || "Awaiting competitor"}{name && winners.get(row.id) === name && <span className="ml-2 text-xs">Winner</span>}</div>)}
                </article>;
              })}
              </div>
            </div>)}
          </div>
        </div>
      </section>;
    })}
  </div>;
}

function SchedulePage({ tournamentId, initialDate }: { tournamentId?: string; initialDate?: string }) {
  const { tournaments } = useTournamentCatalog();
  const schedules = Object.entries(publishedCompetitionSchedules()).filter(([, schedule]) => schedule.activities.length);
  const results = readPublishedResults();
  const [view, setView] = useState<"schedule" | "brackets">("schedule");
  const [selectedTournament, setSelectedTournament] = useState(tournamentId ?? "");
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [dateFilter, setDateFilter] = useState(initialDate ?? "");
  const [areaFilter, setAreaFilter] = useState("");
  const [divisionFilter, setDivisionFilter] = useState("");
  const tournamentTitle = (id: string, fallback: string) => tournaments.find(t => t.id === id)?.name ?? fallback;
  const scoped = schedules.filter(([id]) => !selectedTournament || id === selectedTournament);
  const entries = scoped.flatMap(([, schedule]) => schedule.activities);
  const options = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchesSearch = (row: PublishedSchedule["activities"][number]) => terms.every(term =>
    [row.id, row.competitors, row.division, row.round, row.event, resultDivisionDetails(row.division, row.event).label].join(" ").toLowerCase().includes(term));
  const visibleSchedules = scoped.map(([id, schedule]) => {
    const bracketDivisions = new Set(schedule.activities.filter(row => row.event === "Kyorugi" && matchesSearch(row)).map(row => row.division));
    const visible = schedule.activities.filter(row => view === "brackets"
      ? row.event === "Kyorugi" && bracketDivisions.has(row.division) && (!divisionFilter || row.division === divisionFilter)
      : (!eventFilter || row.event === eventFilter) && (!dateFilter || row.date === dateFilter) &&
        (!areaFilter || `Area ${row.area}` === areaFilter) && matchesSearch(row))
      .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.area - b.area);
    return { id, title: tournamentTitle(id, schedule.tournament), visible };
  }).filter(group => group.visible.length);
  const count = visibleSchedules.reduce((total, group) => total + group.visible.length, 0);
  function clearDetails() {
    setEventFilter(""); setDateFilter(""); setAreaFilter(""); setDivisionFilter("");
  }
  function clearFilters() {
    setSelectedTournament(""); setSearch(""); clearDetails();
  }
  const active = Boolean(selectedTournament || search || eventFilter || dateFilter || areaFilter || divisionFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-zinc-900">Brackets &amp; Schedules</h1>
      <p className="mb-8 mt-2 text-sm text-zinc-500">View published match times, competition areas, divisions, and Kyorugi bracket progression.</p>
        <div role="group" aria-label="Brackets and schedules view" className="mb-4 flex w-fit gap-1 rounded-xl border border-gray-200 bg-white p-1">
          <button type="button" aria-pressed={view === "schedule"} onClick={() => { setView("schedule"); clearDetails(); }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === "schedule" ? "bg-red-50 text-red-800" : "text-zinc-600 hover:bg-gray-50"}`}>
            Schedule
          </button>
          <button type="button" aria-pressed={view === "brackets"} onClick={() => { setView("brackets"); clearDetails(); }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === "brackets" ? "bg-red-50 text-red-800" : "text-zinc-600 hover:bg-gray-50"}`}>
            Brackets
          </button>
        </div>
      <section aria-label="Competition filters" className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block min-w-0 text-xs font-semibold text-slate-600">Tournament
            <select value={selectedTournament} onChange={e => { setSelectedTournament(e.target.value); clearDetails(); }}
              className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 focus:outline-red-600">
              <option value="">All tournaments</option>
              {selectedTournament && !schedules.some(([id]) => id === selectedTournament) && <option value={selectedTournament}>{tournamentTitle(selectedTournament, "Selected tournament")}</option>}
              {schedules.map(([id, schedule]) => <option key={id} value={id}>{tournamentTitle(id, schedule.tournament)}</option>)}
            </select>
          </label>
          <label className="block min-w-0 text-xs font-semibold text-slate-600">Search
            <span className="relative mt-1.5 block">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Athlete, match, or division…"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-normal focus:outline-red-600" />
            </span>
          </label>
          {view === "schedule" ? <>
            <ResultsFilterField label="Event type" value={eventFilter} onChange={setEventFilter} options={["Kyorugi", "Poomsae"]} placeholder="All events" />
            <ResultsFilterField label="Competition date" value={dateFilter} onChange={setDateFilter} options={options(entries.map(row => row.date))} placeholder="All dates" />
            <ResultsFilterField label="Competition area" value={areaFilter} onChange={setAreaFilter} options={options(entries.map(row => `Area ${row.area}`))} placeholder="All areas" />
          </> : <ResultsFilterField label="Division" value={divisionFilter} onChange={setDivisionFilter} options={options(entries.filter(row => row.event === "Kyorugi").map(row => row.division))} placeholder="All divisions" formatOption={value => resultDivisionDetails(value, "Kyorugi").label} />}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <p className="text-xs text-slate-500">{view === "schedule" ? "All match times are in Philippine Time (PHT)." : "Kyorugi elimination brackets. Search results include the entire matching division. Published winners are highlighted."}</p>
          <button type="button" onClick={clearFilters} disabled={!active} className="text-sm font-semibold text-red-700 hover:underline disabled:text-slate-400 disabled:no-underline">Clear filters</button>
        </div>
      </section>
      <p role="status" className="mb-3 text-sm text-slate-600">{count} {view === "brackets" ? "bracket matches" : "scheduled activities"} across {visibleSchedules.length} tournaments</p>
      {!visibleSchedules.length && <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        <p>{!scoped.length ? "No published schedules for this selection." : view === "brackets" ? "No published Kyorugi brackets match your filters." : "No scheduled activities match your filters."}</p>
        {active && <button type="button" onClick={clearFilters} className="mt-3 font-semibold text-red-700 underline">Clear filters</button>}
      </div>}
      <div className="space-y-6">
          {visibleSchedules.map(({ id, title, visible }) => {
            const divisions = [...new Set(visible.map((row) => row.division))];
            const winners = new Map((results[id]?.outcomes ?? []).flatMap(row => row.event === "Kyorugi" && row.won ? [[row.activity, row.athlete] as const] : []));
            const table = <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                      <tr>{(view === "brackets" ? ["Division", "Round", "Match", "Competitors"] : ["Date and time", "Area", "Division", "Competitors"]).map((heading) =>
                        <th scope="col" key={heading} className="px-5 py-3">{heading}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {view === "brackets" ? divisions.map((division) => visible.filter((row) => row.division === division).map((row) => (
                        <tr key={`${id}-${row.id}`}>
                          <td className="px-5 py-4 font-medium">{resultDivisionDetails(row.division, row.event).label}</td>
                          <td className="whitespace-nowrap px-5 py-4">{row.round}</td>
                          <td className="whitespace-nowrap px-5 py-4">{row.id}</td>
                          <td className="px-5 py-4">{row.competitors}</td>
                        </tr>
                      ))) : visible.map((row) => (
                        <tr key={row.id}>
                          <td className="whitespace-nowrap px-5 py-4">{row.date}<br />{formatTime(row.start)} – {formatTime(row.start + row.duration)}</td>
                          <td className="whitespace-nowrap px-5 py-4">Area {row.area}</td>
                          <td className="px-5 py-4"><div className="font-semibold">{row.event}</div>{resultDivisionDetails(row.division, row.event).label}<div className="mt-1 text-xs text-slate-500">{row.id} · {row.round}</div></td>
                          <td className="px-5 py-4">{row.competitors}</td>
                        </tr>
                      ))}
                      {!visible.length && <tr><td colSpan={4} className="px-5 py-8 text-sm text-zinc-500">No bracket matches have been published for this tournament.</td></tr>}
                    </tbody>
                  </table>
                </div>;
            return <details key={JSON.stringify([id, view, active, selectedTournament, search, eventFilter, dateFilter, areaFilter, divisionFilter])} open={active || visibleSchedules.length === 1} className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
              <summary className="cursor-pointer px-5 py-4 font-semibold text-zinc-900 marker:text-zinc-900">{title}<span className="ml-3 text-xs font-normal text-slate-500">{visible.length} {view === "brackets" ? "matches" : "activities"}</span></summary>
              {view === "brackets" ? <>
                <GuestKyorugiBracket rows={visible} winners={winners} />
                <details className="border-t border-slate-100"><summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-slate-600">View match list</summary>{table}</details>
              </> : table}
            </details>;
          })}
      </div>
    </div>
  );
}

// ─── RESULTS PAGE ─────────────────────────────────────────────────────────────

function resultDivisionDetails(raw: string, event: string) {
  const clean = raw.replace(/[–—−]/g, "-").replace(/\s+/g, " ").trim();
  const parts = clean.split(/\s*\/\s*/);
  const age = parts.length >= 4 ? parts[1].replace(/\s*\([^)]*\)/g, "") :
    clean.match(/\b(Toddler|Grade School|Cadet|Junior|Senior)\b/i)?.[0] ?? "";
  const gender = parts.length >= 4 ? parts[2] : clean.match(/\b(Female|Male|Mixed)\b/i)?.[0] ?? "";
  const belt = parts.length >= 4 ? parts[3].split(/[·•]/)[0].trim() :
    clean.match(/\b(?:[\w]+ Dan )?(?:Red-Black|Red|Blue|Black|White|Yellow|Green|Brown) Belt\b|\b(?:Novice|Advanced)\b/i)?.[0] ?? "";
  const rawWeight = event === "Kyorugi" ? clean.split(/[·•]/).slice(1).join(" ").trim() ||
    clean.match(/(?:above|under|over|[+<>≤≥-])?\s*\d+(?:\.\d+)?\s*kg\b/i)?.[0]?.trim() || "" : "";
  const weight = rawWeight
    .replace(/^(?:above\s+)?(\d+(?:\.\d+)?)\s*(?:kg)?\s*(?:to|-)\s*(\d+(?:\.\d+)?)\s*kg$/i, "$1–$2 kg")
    .replace(/^(-|≤|under\s+)(\s*\d+(?:\.\d+)?)\s*kg$/i, (_, _prefix, number) => `≤${number.trim()} kg`)
    .replace(/(\d)kg\b/gi, "$1 kg");
  return { age, gender, belt, weight, label: [age, gender, belt, weight].filter(Boolean).join(" • ") || raw };
}

function ResultsFilterField({ label, value, onChange, options, placeholder, formatOption }: {
  label: string; value: string; onChange: (value: string) => void; options: string[]; placeholder: string;
  formatOption?: (value: string) => string;
}) {
  return <label className="block min-w-0 text-xs font-semibold text-slate-600">
    {label}
      <select value={value} onChange={e => onChange(e.target.value)}
        className="mt-1.5 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 focus:outline-red-600">
        <option value="">{placeholder}</option>
        {options.map(option => <option key={option} value={option}>{formatOption ? formatOption(option) : option}</option>)}
      </select>
  </label>;
}

function ResultsPage() {
  const { tournaments: catalog } = useTournamentCatalog();
  const titles = new Map(catalog.map(item => [item.id, item.name]));
  const [search, setSearch] = useState("");
  const [tournamentFilter, setTournamentFilter] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [ageFilter, setAgeFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [beltFilter, setBeltFilter] = useState("");
  const [weightFilter, setWeightFilter] = useState("");
  const [roundFilter, setRoundFilter] = useState("");
  const [expanded, setExpanded] = useState(false);
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const allResults = Object.entries(readPublishedResults())
    .sort(([, a], [, b]) => b.publishedAt.localeCompare(a.publishedAt))
    .flatMap(([id, book]) => book.outcomes
      .filter(row => row.event === "Poomsae" || row.won)
      .map(row => ({
        id: id + "/" + row.activity, tournamentId: id, match: row.activity, tournament: titles.get(id) ?? book.tournament, date: row.date, event: row.event,
        division: row.division, round: row.round, details: resultDivisionDetails(row.division, row.event), winner: row.athlete,
        runner: row.event === "Kyorugi" ? row.opponent : "—",
        method: row.event === "Kyorugi" ? row.method : "Judges’ score",
        score: row.event === "Kyorugi" ? row.scores.join("–") : row.score.toFixed(2),
      })))
  const resultNames = new Map(allResults.map(row => [row.tournamentId, row.tournament]));
  const tournaments = [...resultNames.keys()].sort((a, b) => resultNames.get(a)!.localeCompare(resultNames.get(b)!));
  const scoped = allResults.filter(row =>
    (!tournamentFilter || row.tournamentId === tournamentFilter) &&
    (!eventFilter || row.event === eventFilter)
  );
  const beltCategory = (belt: string) => /\bblack belt\b/i.test(belt) && !/red-?black/i.test(belt) ? "Black Belt" : belt;
  const options = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const filtered = scoped.filter(row =>
    (!ageFilter || row.details.age === ageFilter) &&
    (!genderFilter || row.details.gender === genderFilter) &&
    (!beltFilter || beltCategory(row.details.belt) === beltFilter) &&
    (!weightFilter || row.details.weight === weightFilter) &&
    (!roundFilter || row.round === roundFilter) &&
    terms.every(term => [row.tournament, row.event, row.division, row.details.label, row.round, row.match, row.winner, row.runner].join(" ").toLowerCase().includes(term))
  );
  const extraCount = [ageFilter, genderFilter, beltFilter, weightFilter, roundFilter].filter(Boolean).length;
  function clearDetails() {
    setAgeFilter(""); setGenderFilter(""); setBeltFilter(""); setWeightFilter(""); setRoundFilter("");
  }
  function clearFilters() {
    setSearch(""); setTournamentFilter(""); setEventFilter(""); clearDetails();
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-red-600 text-xs font-semibold uppercase tracking-widest mb-1">Published competitions</p>
        <h1 className="text-3xl font-bold text-zinc-900">Match Results</h1>
        <p className="text-zinc-500 mt-1">Kyorugi bout winners and individual Poomsae scores.</p>
      </div>

      <section aria-label="Result filters" className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1fr]">
          <label className="block min-w-0 text-xs font-semibold text-slate-600 sm:col-span-2 lg:col-span-1">
            Search results
            <span className="relative mt-1.5 block">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Athlete, opponent, or match…"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-normal focus:outline-red-600" />
            </span>
          </label>
          <ResultsFilterField label="Tournament" value={tournamentFilter} onChange={value => { setTournamentFilter(value); clearDetails(); }} options={tournaments} formatOption={id => resultNames.get(id) ?? id} placeholder="All tournaments" />
          <ResultsFilterField label="Event type" value={eventFilter} onChange={value => { setEventFilter(value); clearDetails(); }} options={["Kyorugi", "Poomsae"]} placeholder="All events" />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button type="button" aria-expanded={expanded} aria-controls="guest-result-division-filters" onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Division &amp; round filters {extraCount > 0 && <span className="rounded-full bg-red-50 px-2 text-red-700">{extraCount}</span>}
            <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
          <button type="button" onClick={clearFilters} disabled={!search && !tournamentFilter && !eventFilter && !extraCount}
            className="text-sm font-semibold text-red-700 hover:underline disabled:cursor-default disabled:text-slate-400 disabled:no-underline">Clear filters</button>
        </div>
        <div id="guest-result-division-filters" hidden={!expanded} className="mt-4">
          <div className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-5">
            <ResultsFilterField label="Age division" value={ageFilter} onChange={setAgeFilter} options={options(scoped.map(row => row.details.age))} placeholder="All ages" />
            <ResultsFilterField label="Gender" value={genderFilter} onChange={setGenderFilter} options={options(scoped.map(row => row.details.gender))} placeholder="All genders" />
            <ResultsFilterField label="Belt classification" value={beltFilter} onChange={setBeltFilter} options={options(scoped.map(row => beltCategory(row.details.belt)))} placeholder="All belts" />
            {eventFilter !== "Poomsae" && <ResultsFilterField label="Weight category" value={weightFilter} onChange={setWeightFilter} options={options(scoped.map(row => row.details.weight))} placeholder="All weights" />}
            <ResultsFilterField label="Match round" value={roundFilter} onChange={setRoundFilter} options={options(scoped.map(row => row.round))} placeholder="All rounds" />
          </div>
        </div>
        {extraCount > 0 && <div className="mt-3 flex flex-wrap gap-2">
          {([["Age", ageFilter, setAgeFilter], ["Gender", genderFilter, setGenderFilter], ["Belt", beltFilter, setBeltFilter], ["Weight", weightFilter, setWeightFilter], ["Round", roundFilter, setRoundFilter]] as const).filter(([, value]) => value).map(([label, value, reset]) =>
            <button key={label} type="button" onClick={() => reset("")} aria-label={`Remove ${label} filter: ${value}`} className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-100">{value}<X aria-hidden="true" className="size-3" /></button>
          )}
        </div>}
      </section>
      <p role="status" className="mb-3 text-sm text-slate-600">{filtered.length} of {allResults.length} results</p>

      <Paginated count={filtered.length} filters={[search, tournamentFilter, eventFilter, ageFilter, genderFilter, beltFilter, weightFilter, roundFilter]}>{(start, end) => (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Match</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Division</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-emerald-600 uppercase tracking-wider">Winner / Performer</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Opponent</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden sm:table-cell">Method</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Score</th>
              </tr>
            </thead>
            <tbody>
              {!filtered.length && <tr><td colSpan={6} className="px-5 py-8 text-zinc-500">
                {allResults.length ? <>No results match these filters. <button type="button" onClick={clearFilters} className="font-semibold text-red-700 underline">Clear filters</button></> : "No results have been published yet."}
              </td></tr>}
              {filtered.slice(start, end).map((r) => (
                <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-4 font-mono text-xs text-gray-500">{r.match} · {r.date}<div className="mt-1 font-sans text-zinc-700">{r.tournament}</div><div className="mt-1 font-sans text-slate-500">{r.round}</div></td>
                  <td className="px-5 py-4 text-gray-700 text-xs">
                    <div className="font-semibold text-slate-800">{r.event}</div>
                    <div className="mt-1">{r.details.label}</div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1.5">
                      {r.runner !== "—" && <Trophy className="size-4 text-emerald-600" />}
                      <span className="font-semibold text-emerald-700 text-sm">{r.winner}<span className="block md:hidden">{r.runner !== "—" && `vs ${r.runner} · `}{r.score}</span></span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-gray-400 text-sm hidden md:table-cell">{r.runner}</td>
                  <td className="px-4 py-4 text-gray-500 text-xs hidden sm:table-cell">{r.method}</td>
                  <td className="px-4 py-4 text-gray-700 font-mono text-xs hidden md:table-cell">{r.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}</Paginated>
    </div>
  );
}

// ─── RANKINGS PAGE ────────────────────────────────────────────────────────────


// ─── TEAMS PAGE ───────────────────────────────────────────────────────────────

function publicAthletes(teams: Team[]) {
  const hidden = new Set<string>();
  const members = new Set<string>();
  const identity = (team: string, id?: string) => JSON.stringify([team, id]);
  for (const team of teams) {
    for (const athlete of rosterForTeam(team, [])) {
      const key = identity(team.name, athlete.athleteId);
      members.add(key);
      if (athlete.email && !readAthletePreferences(athlete.email).publicProfile) hidden.add(key);
    }
  }
  return {
    visible: (row: { team: string; athleteId?: string }) => !hidden.has(identity(row.team, row.athleteId)),
    member: (row: { team: string; athleteId?: string }) => members.has(identity(row.team, row.athleteId)),
  };
}

function TeamsPage({ teams }: { teams: Team[] }) {
  const directory = publicAthletes(teams);
  // Only show names already published by an official, never a private roster.
  const published = Object.values(readPublishedResults()).flatMap(event => event.outcomes)
    .filter(directory.visible).filter(directory.member);
  const [search, setSearch] = useState("");
  const filtered = teams.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      coachingStaff(t).some(coach => coach.name.toLowerCase().includes(search.toLowerCase())) ||
      t.location.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-red-600 text-xs font-semibold uppercase tracking-widest mb-1">Region V</p>
        <h1 className="text-3xl font-bold text-zinc-900">Teams &amp; Clubs</h1>
        <p className="text-zinc-500 mt-1">Registered Taekwondo clubs competing in Region V</p>
      </div>

      <div className="relative mb-8 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search team, coach, or location…"
          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-red-400"
        />
      </div>

      <Paginated count={filtered.length} filters={[search]}>{(start, end) => (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {!filtered.length && <p role="status" className="col-span-full text-sm text-slate-600">{teams.length ? "No teams match your search." : "No teams available yet."}</p>}
          {filtered.slice(start, end).map((t) => (
            <div key={t.id} className="flex h-full min-w-0 flex-col rounded-2xl border border-gray-200 bg-white p-6 transition-shadow hover:shadow-md [overflow-wrap:anywhere]">
              <div className="flex items-center gap-4 mb-4">
                <div className="shrink-0 w-14 h-14 bg-zinc-900 rounded-2xl flex items-center justify-center text-white font-bold text-lg">
                  {t.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                </div>
                <div>
                  <h3 className="font-bold text-zinc-900">{t.name}</h3>
                  <p className="text-zinc-500 text-xs">{t.location}</p>
                </div>
              </div>
              <div className="space-y-1.5 text-sm">
                <StaffList team={t} />
                <div className="flex justify-between">
                  <span className="text-zinc-500">Athletes</span>
                  <span className="font-medium text-zinc-800">{t.athletes}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Gold Medals</span>
                  <span className="flex items-center gap-1 font-medium text-yellow-600"><Medal className="size-3.5" /> {t.gold}</span>
                </div>
              </div>
              <Dialog>
                <DialogTrigger className="mt-auto w-full rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-gray-50">
                  View Team
                </DialogTrigger>
                <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto rounded-2xl bg-white text-zinc-900 [overflow-wrap:anywhere]">
                  <DialogTitle className="pr-6">{t.name}</DialogTitle>
                  <DialogDescription>{t.location && `${t.location} · `}{t.athletes} athletes · {t.tournaments} events</DialogDescription>
                  <h3 className="font-semibold">Coaching staff</h3>
                  <StaffList team={t} />
                  {readCoachSettings(t.headCoach.email).showRoster && <PublishedRoster
                    names={[...new Map(published.filter(row => row.team === t.name).map(row => [row.athleteId, row.athlete])).values()].sort()} />}
                </DialogContent>
              </Dialog>
            </div>
          ))}
        </div>
      )}</Paginated>
    </div>
  );
}

// ─── ATHLETES PAGE ────────────────────────────────────────────────────────────

function PublishedRoster({ names }: { names: string[] }) {
  if (!names.length) return null;
  return <>
    <h3 className="font-semibold">Athletes with published results</h3>
    <Paginated count={names.length}>{(start, end) =>
      <ul className="space-y-2 text-sm">{names.slice(start, end).map((name, index) => <li key={index}>{name}</li>)}</ul>
    }</Paginated>
  </>;
}

function AthletesPage({ teams, onRankings, initialTournament }: { teams: Team[]; onRankings: () => void; initialTournament?: string }) {
  const directory = publicAthletes(teams);
  const { tournaments } = useTournamentCatalog();
  const titles = new Map(tournaments.map(item => [item.id, item.name]));
  const [search, setSearch] = useState("");
  const [tournament, setTournament] = useState(initialTournament ?? "");
  const publications = Object.entries(readPublishedResults())
    .filter(([, event]) => event.outcomes.length || event.placements.length)
    .sort(([, a], [, b]) => b.publishedAt.localeCompare(a.publishedAt));
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = publications
    .filter(([id]) => !tournament || id === tournament)
    .map(([id, event]) => {
      const matches = (row: { athlete: string; team: string; division: string; athleteId?: string }) => {
        if (!directory.visible(row)) return false;
        const searchable = `${row.athlete} ${row.team} ${row.division}`.toLowerCase();
        return terms.every(term => searchable.includes(term));
      };
      return { id, ...event, tournament: titles.get(id) ?? event.tournament, placements: event.placements.filter(matches), outcomes: event.outcomes.filter(matches) };
    }).filter(event => event.placements.length || event.outcomes.length);

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950">Athlete Results</h1>
          <p className="mt-1 text-sm text-zinc-600">Find athletes’ published placements, match outcomes, and performance scores.</p>
        </div>
        <button type="button" onClick={onRankings} className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-50">
          View published rankings
        </button>
      </header>
      <section className="grid gap-4 rounded-2xl border border-zinc-200 border-t-4 border-t-red-700 bg-white p-5 sm:grid-cols-2">
        <label className="text-sm font-semibold text-zinc-800">
          Search by athlete, team, or division
          <input type="search" value={search} onChange={event => setSearch(event.target.value)}
            className="mt-2 block w-full rounded-lg border border-zinc-300 px-3 py-2 font-normal focus:outline-red-700" />
        </label>
        <label className="text-sm font-semibold text-zinc-800">
          Tournament
          <select value={tournament} onChange={event => setTournament(event.target.value)}
            className="mt-2 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-normal">
            <option value="">All tournaments</option>
            {publications.map(([id, event]) => <option key={id} value={id}>{titles.get(id) ?? event.tournament}</option>)}
          </select>
        </label>
      </section>

      {shown.length === 0 && <p role="status" className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">
        {publications.length ? "No published athlete results match these filters." : "No athlete results have been published yet."}
      </p>}
      <Paginated count={shown.length} filters={[search, tournament]}>{(start, end) => (<>
        {shown.slice(start, end).map(event => (
          <details key={event.id} open={terms.length > 0 || shown.length === 1 ? true : undefined}
            className="rounded-2xl border border-zinc-200 bg-white p-5">
            <summary className="cursor-pointer font-semibold text-zinc-950">{event.tournament}</summary>
            <div className="grid gap-4 lg:grid-cols-2">
            {event.placements.length > 0 && <>
              <section className="mt-4 rounded-xl border border-zinc-200 p-4">
              <h2 className="text-sm font-semibold text-zinc-900">Final placements</h2>
              <Paginated count={event.placements.length} filters={[search, tournament]}>{(start, end) => (
                <ul className="mt-2 divide-y divide-zinc-100">
                  {event.placements.slice(start, end).map((row, index) => <li key={index} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                    <div><p className="font-medium text-zinc-900">{row.athlete}</p><p className="text-zinc-600">{row.team}</p><p className="text-zinc-600">{row.division}</p></div>
                    <span className="font-semibold text-red-800">Place {row.place} · {row.points} points earned</span>
                  </li>)}
                </ul>
              )}</Paginated>
              </section>
            </>}
            {event.outcomes.length > 0 && <>
              <section className="mt-4 rounded-xl border border-zinc-200 p-4">
              <h2 className="text-sm font-semibold text-zinc-900">Match and performance results</h2>
              <Paginated count={event.outcomes.length} filters={[search, tournament]}>{(start, end) => (
                <ul className="mt-2 divide-y divide-zinc-100">
                  {event.outcomes.slice(start, end).map((row, index) => <li key={index} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                    <div><p className="font-medium text-zinc-900">{row.athlete}</p><p className="text-zinc-600">{row.team} · {row.division} · {row.round}</p></div>
                    <span className="text-zinc-700">{row.event === "Kyorugi"
                      ? `${row.won ? "Win" : "Loss"} vs. ${row.opponent} (${row.scores.join("–")})`
                      : `Score ${row.score}`}</span>
                  </li>)}
                </ul>
              )}</Paginated>
              </section>
            </>}
            </div>
          </details>
        ))}
      </>)}</Paginated>
    </div>
  );
}

// ─── ANNOUNCEMENTS PAGE ───────────────────────────────────────────────────────

type CompetitionUpdate = {
  id: string; title: string; date: string; category: "Schedule" | "Results" | "Rankings";
  page: "schedule" | "athletes" | "rankings"; tournamentId?: string;
};

function publishedCompetitionUpdates(): CompetitionUpdate[] {
  const schedules = Object.entries(readScheduleData<PublishedSchedule>(publishedScheduleKey))
    .flatMap(([id, event]): CompetitionUpdate[] => event.activities.length && event.publishedAt ? [{
      id: `schedule:${id}`, title: `${event.tournament} schedule published`,
      date: event.publishedAt, category: "Schedule", page: "schedule", tournamentId: id,
    }] : []);
  const results = Object.entries(readPublishedResults())
    .filter(([, event]) => event.outcomes.length || event.placements.length)
    .map(([id, event]): CompetitionUpdate => ({
      id: `results:${id}`, title: `${event.tournament} results published`,
      date: event.publishedAt, category: "Results", page: "athletes", tournamentId: id,
    }));
  const ranking = readPublishedRankings();
  const updates = [...schedules, ...results];
  if (ranking) updates.push({
    id: "rankings", title: "Athlete and team rankings published",
    date: ranking.publishedAt, category: "Rankings", page: "rankings",
  });
  return updates.sort((a, b) => b.date.localeCompare(a.date));
}

function AnnouncementsPage({ openUpdate }: { openUpdate: (update: CompetitionUpdate) => void }) {
  const [category, setCategory] = useState("All");
  const updates = publishedCompetitionUpdates();
  const visible = category === "All" ? updates : updates.filter(update => update.category === category);
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-10 sm:px-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950">Announcements</h1>
        <p className="mt-1 text-sm text-zinc-600">Recent publications from the competition portal.</p>
      </header>
      <section className="overflow-hidden rounded-2xl border border-zinc-200 border-t-4 border-t-red-700 bg-white">
        <div role="group" aria-label="Filter announcements" className="flex flex-wrap gap-2 border-b border-zinc-200 p-4">
          {["All", "Schedule", "Results", "Rankings"].map(item => <button key={item} type="button"
            aria-pressed={category === item} onClick={() => setCategory(item)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${category === item ? "bg-red-700 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}>
            {item}
          </button>)}
        </div>
        {visible.length ? (
          <Paginated count={visible.length} filters={[category]}>{(start, end) => (
            <ul className="divide-y divide-zinc-100">
              {visible.slice(start, end).map(update => <li key={update.id}>
                <button type="button" onClick={() => openUpdate(update)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-zinc-50">
                  <span>
                    <span className="block text-xs font-medium text-zinc-600">{update.category} · {new Date(update.date).toLocaleDateString("en-PH", { dateStyle: "medium" })}</span>
                    <span className="mt-1 block font-semibold text-zinc-900">{update.title}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-red-700" />
                </button>
              </li>)}
            </ul>
          )}</Paginated>
        ) : <p role="status" className="p-5 text-sm text-zinc-600">
          {updates.length ? "No publications in this category." : "No schedules, results, or rankings have been published yet."}
        </p>}
      </section>
    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export function GuestView({ teams, onLogin, onAthleteRegister }: GuestViewProps) {
  const [page, setCurrentPage] = useState<GuestPage>("home");
  const [tournamentId, setTournamentId] = useState<string>();
  const [initialDate, setInitialDate] = useState<string>();
  const setPage = (next: GuestPage) => { setInitialDate(undefined); setTournamentId(undefined); setCurrentPage(next); };
  const openDate = (next: "schedule" | "event-calendar", date: string, id?: string) => {
    setInitialDate(date);
    setTournamentId(id);
    setCurrentPage(next);
  };
  const openTournament = (next: "event-calendar" | "schedule", id: string) => {
    setInitialDate(undefined);
    setTournamentId(id);
    setCurrentPage(next);
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const openUpdate = (update: CompetitionUpdate) => {
    setInitialDate(undefined);
    setTournamentId(update.tournamentId);
    setCurrentPage(update.page);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, tournamentId, initialDate]);

  const renderPage = () => {
    switch (page) {
      case "home": return <HomePage openDate={openDate} teams={teams} openTournament={openTournament} openUpdate={openUpdate} setPage={setPage} onAthleteLogin={onLogin} onAthleteRegister={onAthleteRegister} />;
      case "tournaments": return <TournamentsPage openTournament={openTournament} />;
      case "event-calendar": return <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"><EventCalendar key={tournamentId ?? initialDate ?? "all"} initialDate={initialDate} audience="guest" initialTournament={tournamentId} onSchedule={(id) => openTournament("schedule", id)} /></div>;
      case "schedule": return <SchedulePage key={tournamentId ?? initialDate ?? "all"} initialDate={initialDate} tournamentId={tournamentId} />;
      case "results": return <ResultsPage />;
      case "rankings": return <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"><PublishedRankings /></div>;
      case "teams": return <TeamsPage teams={teams.filter(team => readCoachSettings(team.headCoach.email).showTeamProfile)} />;
      case "athletes": return <AthletesPage teams={teams} key={tournamentId ?? "all"} initialTournament={tournamentId} onRankings={() => setPage("rankings")} />;
      case "announcements": return <AnnouncementsPage openUpdate={openUpdate} />;
      case "coach-apply": return <CoachApplicationPortal existingTeams={teams} onLogin={onLogin} initialMode="apply" onBack={() => setPage("home")} />;
      case "coach-status": return <CoachApplicationPortal existingTeams={teams} onLogin={onLogin} initialMode="status" onBack={() => setPage("home")} />;
      default: return <HomePage openDate={openDate} teams={teams} openTournament={openTournament} openUpdate={openUpdate} setPage={setPage} onAthleteLogin={onLogin} onAthleteRegister={onAthleteRegister} />;
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-950">
      <Header
        page={page}
        setPage={setPage}
        onLogin={onLogin}
        onAthleteRegister={onAthleteRegister}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <main className={`min-w-0 flex-1 ${page !== "home" && !page.startsWith("coach-") ? "guest-directory" : ""}`}>{renderPage()}</main>
      <Footer setPage={setPage} />
    </div>
  );
}
