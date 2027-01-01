import { calendarConflicts, dateKey } from "../lib/tournamentCalendar"
import { Paginated } from "./Paginated";
import { OfficialReports } from "./OfficialReports"
import { OfficialBeltPromotions } from "./BeltPromotionViews"
import { pendingApplication, readBeltRecords } from "../lib/beltPromotions"
import { MedalTallyView } from "./MedalTallyView"
import { RankingBoard } from "./RankingBoard"
import { buildRankingSnapshot, rankingsKey, readPublishedRankings, type RankingSnapshot } from "../lib/publishedRankings"
import { useTournamentCatalog } from "../lib/tournamentCatalog"
import { drawSettingsKey, type DivisionDrawSettings, type TournamentDrawSettings } from "../lib/competitionDraw"
import { defaultMedalWeights, resultsKey, type MedalWeights, type ResultBook } from "../lib/competitionResults"
import { draftScheduleKey, publishedScheduleKey, readScheduleData, scheduleDivisions, scheduleSource, type ScheduleDraft } from "../lib/matchSchedule"
import { StaffList } from "./CoachingStaff"
import { rosterForTeam, teamRecords } from "../lib/rosters"
import { beltRankOption } from "../lib/beltRanks"
import { coachingStaff, type Team } from "../lib/teams"
import { useEffect, useRef, useState } from "react"
import { registrationStorageKey } from "../lib/registrations"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./ui/sheet"
import {
  LayoutDashboard,
  Trophy,
  ClipboardList,
  UserCheck,
  Users,
  GitBranch,
  Calendar,
  CheckSquare,
  BarChart2,
  Medal,
  Award,
  FileText,
  Bell,
  Settings,
  Menu,
  ChevronRight,
  XCircle,
  Search,
  Plus,
  Ban,
  RotateCcw,
} from "lucide-react"
import { TournamentDialog, tournamentDates, formats, type Tournament } from "./TournamentDialog"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog"
import { participation, readTournamentRegistrations, removeTournamentRegistration, type Registration } from "../lib/registrations"
import { BracketGenerator } from "./BracketGenerator"
import { RoleSwitcher } from "./RoleSwitcher"
import { Brand, MobileBrand, systemName } from "./Brand"
import { UserGuide } from "./UserGuide"
import { EventCalendar } from "./EventCalendar"
import { CoachVerificationView } from "./CoachVerificationView"
import { MatchScheduleView } from "./MatchScheduleView"
import { MatchResultsView } from "./MatchResultsView"
import { resultsPublicationKey } from "../lib/publishedResults"
import { OfficialAvatar } from "./OfficialAvatar"
import { readOfficialProfile, removeOfficialProfileAvatar, saveOfficialProfileAvatar } from "../lib/officialProfiles"
import { listOfficialRegistrationsApi, removeTournamentRegistrationApi } from "../lib/apiRegistrations"
import { listCompetitionArtifactsApi, saveCompetitionArtifactApi, saveScopedCompetitionArtifactApi, deleteCompetitionArtifactApi } from "../lib/apiCompetition"
import { listNotificationsApi, markAllNotificationsReadApi, markNotificationReadApi, type ApiNotification } from "../lib/apiNotifications"
import { medalTalliesKey, reportsKey } from "../lib/competitionStorage"
import type { AuthUser, UserRole } from "./LoginPage"
import { teamCoaches, isPendingCoach, type CoachApplication } from "../lib/coachApplications"

// ─── Shared UI ────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-amber-100 text-amber-700 border border-amber-200",
    active: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    removed: "bg-red-100 text-red-700",
    Registered: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    rejected: "bg-red-100 text-red-700 border border-red-200",
    verified: "bg-blue-100 text-blue-700 border border-blue-200",
    suspended: "bg-zinc-100 text-zinc-600 border border-zinc-200",
    correction_needed: "bg-orange-100 text-orange-700 border border-orange-200",
    "Registration Open":
      "bg-emerald-100 text-emerald-700 border border-emerald-200",
    "Registration Closed":
      "bg-amber-100 text-amber-700 border border-amber-200",
    Upcoming: "bg-blue-100 text-blue-700 border border-blue-200",
    Ongoing: "role-primary-muted role-primary-text border role-primary-border",
    Completed: "bg-zinc-100 text-zinc-500 border border-zinc-200",
    "Not Eligible": "bg-zinc-100 text-zinc-500 border border-zinc-200",
    "Eligible for Review":
      "bg-amber-100 text-amber-700 border border-amber-200",
    "Pending Approval": "bg-blue-100 text-blue-700 border border-blue-200",
    Approved: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    Rejected: "bg-red-100 text-red-700 border border-red-200",
  }
  const label =
    status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ")
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${map[status] ?? "bg-zinc-100 text-zinc-500"}`}
    >
      {label}
    </span>
  )
}

function SectionHeader({
  title,
  sub,
  action,
}: {
  title: string
  sub?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{title}</h1>
        {sub && <p className="text-gray-500 text-sm mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

// ─── Sub-views ───────────────────────────────────────────────────────────────

function OverviewView({
  pendingCoaches, verifiedCount, teams, tournaments, registrations, books, draws, onNavigate, onDraw,
}: {
  pendingCoaches: number
  verifiedCount: number
  teams: Team[]
  tournaments: Tournament[]
  registrations: Registration[]
  books: Record<string, ResultBook>
  draws: Record<string, TournamentDrawSettings>
  onNavigate: (view: ViewId) => void
  onDraw: (id: string) => void
}) {
  const roster = teams.flatMap(team => rosterForTeam(team))
  const openCount = tournaments.filter((item) => item.status === "Registration Open").length
  const ongoingCount = tournaments.filter((item) => item.status === "Ongoing").length
  const pendingPromotions = Object.values(readBeltRecords()).filter(pendingApplication).length
  const drafts = readScheduleData<ScheduleDraft>(draftScheduleKey)
  const now = new Date()
  const today = dateKey(now)
  now.setDate(now.getDate() + 29)
  const end = dateKey(now)
  let upcomingMatches = 0
  const regChartData = tournaments.map((item) => {
    const entries = registrations.filter((entry) => entry.tournament === (item.registrationName ?? item.name))
    const book = books[item.id]
    const draft = drafts[item.id]
    const validDraft = draft && draft.source === (book?.source ?? scheduleSource(entries, item, draws[item.id]))
    const rows = (validDraft ? draft.activities : book?.activities) ?? []
    if (item.status !== "Cancelled") {
      upcomingMatches += rows.filter((row) => row.event === "Kyorugi" && !book?.outcomes[row.id] &&
        row.date >= today && row.date <= end).length
    }
    return { id: item.id, name: item.name, athletes: entries.filter(entry => entry.status === "approved").length }
  })
  const completedMatches = Object.values(books).reduce((count, book) =>
    count + Object.values(book.outcomes).filter((outcome) => outcome.event === "Kyorugi").length, 0)
  const beltDistData = [
    { name: "Black Belt", color: "#1c1917", pattern: /black|dan|poom/i, value: 0 },
    { name: "Red Belt", color: "#dc2626", pattern: /red/i, value: 0 },
    { name: "Blue Belt", color: "#2563eb", pattern: /blue/i, value: 0 },
    { name: "Green Belt", color: "#16a34a", pattern: /green/i, value: 0 },
    { name: "Purple Belt", color: "#a855f7", pattern: /purple/i, value: 0 },
    { name: "Brown Belt", color: "#92400e", pattern: /brown/i, value: 0 },
    { name: "Orange Belt", color: "#f97316", pattern: /orange/i, value: 0 },
    { name: "Yellow Belt", color: "#ca8a04", pattern: /yellow/i, value: 0 },
    { name: "Other or unspecified", color: "#71717a", pattern: /./, value: 0 },
  ]
  for (const athlete of roster) {
    const group = beltDistData.find((item) => item.pattern.test(athlete.belt)) ?? beltDistData[beltDistData.length - 1]
    group.value++
    if (group.name === "Other or unspecified") {
      const recognized = beltRankOption(athlete.belt)
      if (recognized) group.color = recognized.color
    }
  }
  const beltsWithAthletes = beltDistData.filter((item) => item.value > 0)
  const reviews = [
    { label: "Coach applications", count: pendingCoaches, icon: UserCheck, view: "coaches" },
    { label: "Belt promotion applications", count: pendingPromotions, icon: Award, view: "promotions" },
  ] as const
  const totalPending = pendingCoaches + pendingPromotions
  const maxRegistrations = Math.max(1, ...regChartData.map((row) => row.athletes))

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">Official Dashboard</h1>
        <button type="button" onClick={() => onNavigate("calendar")}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-gray-50">
          <Calendar aria-hidden="true" className="size-4" /> Event Calendar
        </button>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="rounded-2xl bg-slate-900 p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><Trophy aria-hidden="true" className="size-5 text-sky-300" /> Competition activity</h2>
            <button type="button" onClick={() => onNavigate("tournaments")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800">
              Tournaments <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>
          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ["Active tournaments", openCount + ongoingCount, `${openCount} registration open, ${ongoingCount} ongoing`],
              ["Upcoming Kyorugi matches", upcomingMatches, "Next 30 days"],
              ["Recorded Kyorugi results", completedMatches, "All tournaments"],
            ].map(([label, value, detail]) => (
              <div key={label} className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
                <dt className="text-sm font-medium text-slate-100">{label}</dt>
                <dd className="mt-1 text-3xl font-semibold tabular-nums">{value}</dd>
                <dd className="mt-1 text-xs text-slate-300">{detail}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-zinc-900">Review queue</h2>
            <span className="text-sm text-zinc-600">{totalPending ? `${totalPending} awaiting action` : "All caught up"}</span>
          </div>
          <ul className="mt-3 divide-y divide-gray-100">
            {reviews.map(({ label, count, icon: Icon, view }) => (
              <li key={view}>
                <button type="button" onClick={() => onNavigate(view)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-gray-50">
                  <Icon aria-hidden="true" className="size-4 shrink-0 role-primary-text" />
                  <span className="flex-1 text-sm font-medium text-zinc-800">{label}</span>
                  <span className="min-w-6 text-center text-sm font-semibold tabular-nums text-zinc-700">{count}</span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <dl className="grid divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[
          ["Athletes on team rosters", roster.length],
          ["Verified coaches", verifiedCount],
          ["Teams", teams.length],
        ].map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 px-5 py-4">
            <dt className="text-sm text-zinc-600">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums text-zinc-900">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="font-semibold text-zinc-900">Registrations by tournament</h2>
          <p className="mt-1 text-sm text-zinc-600">Select a tournament to manage its draw, schedule and results.</p>
          {regChartData.length ? <ul className="mt-4 space-y-3">
            {regChartData.map(({ id, name, athletes }) => (
              <li key={id}>
                <button onClick={() => onDraw(id)} className="flex w-full items-center gap-2 rounded text-left text-sm font-medium text-blue-700 hover:underline">
                  <span className="flex-1">{name}</span><span className="tabular-nums text-zinc-800">{athletes}</span>
                  <ChevronRight aria-hidden="true" className="size-4" />
                </button>
                <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full role-primary-bg" style={{ width: `${100 * athletes / maxRegistrations}%` }} />
                </div>
              </li>
            ))}
          </ul> : <p className="mt-3 text-sm text-zinc-500">No tournaments to show yet.</p>}
        </section>
        <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="font-semibold text-zinc-900">Athletes by belt</h2>
          {beltsWithAthletes.length ? <ul className="mt-3 divide-y divide-gray-100">
            {beltsWithAthletes.map(({ name, color, value }) => (
              <li key={name} className="flex items-center gap-3 py-2 text-sm">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="flex-1 text-zinc-700">{name}</span><span className="font-semibold tabular-nums">{value}</span>
              </li>
            ))}
          </ul> : <p className="mt-3 text-sm text-zinc-500">No athletes on team rosters yet.</p>}
        </section>
      </div>
    </div>
  )
}

function TournamentsView({ user, tournaments, setTournaments, initialTournament, onCalendar, onDraw, onTournamentSave }: {
  onDraw: (id: string) => void
  user: AuthUser
  initialTournament: string
  onCalendar: (id: string) => void
  tournaments: Tournament[]
  setTournaments: React.Dispatch<React.SetStateAction<Tournament[]>>
  onTournamentSave?: (tournament: Tournament, isNew: boolean) => Promise<Tournament>
}) {
  const [search, setSearch] = useState("")

  const [selected, setSelected] = useState<Tournament | "new" | null>(() => tournaments.find((item) => item.id === initialTournament) ?? null)
  const [notice, setNotice] = useState("")
  const [saving, setSaving] = useState(false)

  async function applyTournament(item: Tournament) {
    const isNew = selected === "new"
    setSaving(true)
    setNotice("")
    try {
      const saved = onTournamentSave ? await onTournamentSave(item, isNew) : item
      if (!onTournamentSave) {
        setTournaments(current => isNew ? [saved, ...current] : current.map(t => t.id === saved.id ? saved : t))
      }
      setNotice(isNew ? "Tournament created." : "Tournament updated.")
      setSelected(null)
      setSearch("")
    } catch (failure) {
      setNotice(failure instanceof Error ? failure.message : "Could not save this tournament.")
    } finally {
      setSaving(false)
    }
  }

  const filtered = tournaments.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.venue.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Tournaments</h1>
          <p className="mt-0.5 text-sm text-gray-500">Select a name to view or edit details, or open the draw to prepare the competition.</p>
        </div>
        <button onClick={() => setSelected("new")} className="flex items-center gap-2 rounded-lg role-primary-bg px-4 py-2 text-sm font-semibold text-white role-primary-bg-hover">
          <Plus className="size-4" /> New Tournament
        </button>
      </div>
      {notice && <p role="status" className="mb-4 text-sm text-green-800">{notice}</p>}
      {selected && (
        <TournamentDialog
          original={selected === "new" ? undefined : selected}
          organizer={user.name || user.email}
          onClose={() => setSelected(null)}
          onSave={applyTournament}
          onCalendar={onCalendar}
          onDraw={onDraw}
        />
      )}

      {saving && <p role="status" className="mb-4 text-sm text-blue-800">Saving tournament…</p>}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 border-b border-gray-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              aria-label="Search tournaments by name or venue"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tournaments…"
              className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none role-focus-border bg-gray-50"
            />
          </div>
        </div>
        <Paginated count={filtered.length} filters={[search]}>{(start, end) => (
          <div className="overflow-x-auto">
            <div className="divide-y divide-gray-100 xl:hidden">
              {filtered.slice(start, end).map(t => (
                <div key={t.id}>
                  <button onClick={() => setSelected(t)}
                    className="block w-full space-y-2 p-4 text-left text-sm hover:bg-gray-50 [overflow-wrap:anywhere]">
                    <span className="flex items-center justify-between gap-2 font-semibold text-gray-900">
                      {t.name}<ChevronRight className="size-4 shrink-0" />
                    </span>
                    <span className="block text-gray-600">{tournamentDates(t)} &middot; {t.venue}</span>
                    <span className="block text-gray-600">{formats(t)}</span>
                    <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                      {t.teams} teams &middot; {t.athletes} registered athletes <StatusBadge status={t.status} />
                    </span>
                  </button>
                  <button className="mb-4 ml-4 rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                    aria-label={`Open draw for ${t.name}`} onClick={() => onDraw(t.id)}>Open draw</button>
                </div>
              ))}
            </div>
            <table className="hidden w-full text-sm xl:table">
              <thead>
                <tr className="border-b border-gray-100">
                  {["Tournament", "Dates and venue", "Participation", "Status", "Action"].map(label =>
                    <th scope="col" key={label} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-600">{label}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.slice(start, end).map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-4">
                      <button className="text-left font-semibold text-blue-700 hover:underline [overflow-wrap:anywhere]" onClick={() => setSelected(t)}>{t.name}</button>
                      <p className="mt-1 text-xs text-zinc-600">{formats(t)}</p>
                    </td>
                    <td className="px-4 py-4">
                      {tournamentDates(t)}
                      <p className="mt-1 text-xs text-zinc-600 [overflow-wrap:anywhere]">{t.venue}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      {t.teams} teams
                      <p className="mt-1 text-xs text-zinc-600">{t.athletes} registered athletes</p>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-5 py-4">
                      <button aria-label={`Open draw for ${t.name}`} onClick={() => onDraw(t.id)}
                        className="whitespace-nowrap rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                        Open draw
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="py-12 text-center text-gray-400">
                No tournaments found.
              </div>
            )}
          </div>
        )}</Paginated>
      </div>
    </div>
  )
}

const reviewFilters = {
  all: "All",
  approved: "Registered",
  removed: "Removed",
  rejected: "Rejected",
  correction_needed: "Correction needed",
}

type ReviewFilter = keyof typeof reviewFilters

function RegistrationsView({ regs, ownTeams, books, onRemove, tournaments, initialTournament, onDraw }: {
  tournaments: Tournament[]
  initialTournament: string
  onDraw: (id: string) => void
  regs: Registration[]
  ownTeams: Set<string>

  onRemove: (id: string, entry: Registration, reason: string) => void | Promise<void>
  books: Record<string, ResultBook>
}) {
  const [search, setSearch] = useState("")
  const names = new Map(tournaments.map(t => [t.registrationName ?? t.name, t]))
  const initial = tournaments.find(t => t.id === initialTournament)
  const [statusFilter, setStatusFilter] = useState<ReviewFilter>("approved")
  const [tournament, setTournament] = useState(initial?.registrationName ?? initial?.name ?? "")
  const selected = names.get(tournament)
  const [error, setError] = useState("")
  const [decision, setDecision] = useState<Registration | null>(null)
  const [notice, setNotice] = useState("")
  const query = search.trim().toLowerCase()
  const matches = regs.filter(r =>
    (!tournament || r.tournament === tournament) && [r.athleteName, r.team, names.get(r.tournament)?.name ?? r.tournament, r.coach].some(value => value.toLowerCase().includes(query))
  )
  const filtered = matches.filter(r => statusFilter === "all" || r.status === statusFilter)
  const ownTeam = (entry: Registration) => ownTeams.has(entry.team.trim().toLowerCase())

  async function confirmRemoval(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!decision || ownTeam(decision)) return
    const entry = decision
    const remarks = String(new FormData(event.currentTarget).get("remarks") ?? "").trim()
    try {
      await onRemove(names.get(entry.tournament)?.id ?? "", entry, remarks)
      setNotice(entry.athleteName + " removed from " + entry.division + ". The coach can see your reason in Registrations.")
      setDecision(null)
      setError("")
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not remove this entry.")
    }
  }

  return (
    <div>
      <SectionHeader
        title="Athlete Registrations"
        action={selected && <button onClick={() => onDraw(selected.id)} className="rounded-lg role-primary-bg px-4 py-2 text-sm font-semibold text-white role-primary-bg-hover">Open draw</button>}
        sub="Coach registrations enter the draw automatically. Remove an incorrect entry and tell the coach what needs fixing."
      />

      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <div className="relative min-w-0 basis-full xl:flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="search"
            aria-label="Search athlete, team, coach or tournament"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setNotice("") }}
            placeholder="Search registrations…"
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none role-focus-border bg-white"
          />
        </div>
        <label className="min-w-0 max-w-full text-sm font-medium text-zinc-700">Tournament
          <select className="mt-1 block w-full max-w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal"
            value={tournament} onChange={(event) => { setTournament(event.target.value); setNotice("") }}>
            <option value="">All tournaments</option>
            {[...new Set([...names.keys(), ...regs.map(entry => entry.tournament)])].sort().map(name => <option key={name} value={name}>{names.get(name)?.name ?? name}</option>)}
          </select>
        </label>
        <div role="group" aria-label="Registration status" className="flex flex-wrap gap-2">
          {(Object.keys(reviewFilters) as ReviewFilter[]).filter(s =>
            s === "all" || s === "approved" || s === "removed" || regs.some(entry => entry.status === s)
          ).map(s => (
            <button
              key={s}
              aria-pressed={statusFilter === s}
              onClick={() => { setStatusFilter(s); setNotice("") }}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? "role-primary-soft role-primary-border role-primary-text"
                  : "border-gray-300 bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              {reviewFilters[s]} ({s === "all" ? matches.length : matches.filter(r => r.status === s).length})
            </button>
          ))}
        </div>
      </div>

      {notice && <p role="status" className="mb-4 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">{notice}</p>}
      <Paginated count={filtered.length} filters={[search, tournament, statusFilter]}>{(start, end) => (
        <section className="overflow-x-auto rounded-xl border border-gray-200 bg-white" aria-label="Competition registrations">
          <table className="competition-activity-table w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-zinc-600">
              <tr>{["Athlete", "Tournament and division", "Entry details", "Status", "Action"].map((label) =>
                <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.slice(start, end).map((r) => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td data-label="Athlete" className="px-4 py-3">
                    <p className="font-semibold text-zinc-900">{r.athleteName}</p>
                    <p className="text-xs text-zinc-600">{r.team}</p>
                  </td>
                  <td data-label="Tournament and division" className="px-4 py-3">
                    {names.get(r.tournament)?.name ?? r.tournament}<p className="text-xs text-zinc-600">{r.division}</p>
                  </td>
                  <td data-label="Entry details" className="px-4 py-3 text-xs text-zinc-600">
                    <p>{r.belt}, {r.weight}, age {r.age}</p>
                    <p>Coach {r.coach}</p>
                    <p>Submitted {new Date(r.submittedAt).toLocaleDateString("en-PH")}</p>
                  </td>
                  <td data-label="Status" className="px-4 py-3">
                    <StatusBadge status={r.status === "approved" ? "Registered" : r.status} />
                    {r.reviewedBy && <p className="mt-1 text-xs text-zinc-600">{r.status === "removed" ? "Removed" : "Reviewed"} by {r.reviewedBy}</p>}
                    {r.remarks && <p className="mt-1 break-words text-xs text-zinc-600">{r.remarks}</p>}
                  </td>
                  <td data-label="" className="px-4 py-3">
                    {r.status === "approved" && (!names.has(r.tournament) || books[names.get(r.tournament)!.id] ? (
                      <span className="text-xs text-zinc-500">Registration locked</span>
                    ) : ownTeam(r) ? (
                      <span className="text-xs font-medium text-amber-800">Requires another Official</span>
                    ) : (
                      <button type="button" onClick={() => { setError(""); setDecision(r) }}
                        className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">Remove entry</button>
                    ))}
                  </td>
                </tr>
              ))}
              {!filtered.length && <tr><td className="px-4 py-8 text-sm text-zinc-500" colSpan={5}>
                No registrations match the current filters.
                <button className="ml-3 font-medium role-primary-text" onClick={() => {
                  setSearch(""); setTournament(""); setStatusFilter("all"); setNotice("")
                }}>Clear filters</button>
              </td></tr>}
            </tbody>
          </table>
        </section>
      )}</Paginated>
      {decision && (
        <Dialog open onOpenChange={open => { if (!open) setDecision(null) }}>
          <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-2xl bg-white text-gray-900">
            <DialogTitle className="pr-6 text-lg">
              Remove this competition entry?
            </DialogTitle>
            <DialogDescription>
              This affects only the selected division. The team roster stays unchanged. Any saved draw for this division and the tournament’s draft and published schedules will be cleared. Rebuild and publish the schedule after correcting the entries.
            </DialogDescription>
            <div className="space-y-1 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              <p className="font-semibold text-gray-900">{decision.athleteName}</p>
              <p>{names.get(decision.tournament)?.name ?? decision.tournament}</p>
              <p>{decision.division} · {decision.weight}</p>
              <p>{decision.belt} · {decision.age} yrs</p>
              <p>{decision.coach} · {decision.team}</p>
            </div>
            <form onSubmit={confirmRemoval}>
              {error && <p role="alert" className="mb-2 text-sm text-red-700">{error}</p>}
              <label className="text-sm font-medium">Reason for removal (shared with the coach)
                <textarea required name="remarks" rows={3} maxLength={500}
                  className="mt-2 block w-full rounded-lg border border-gray-300 p-3 font-normal focus:border-blue-600" />
              </label>
              <div className="mt-5 flex flex-col-reverse gap-2 text-sm font-medium sm:flex-row sm:justify-end">
                <button type="button" className="rounded-lg border border-gray-200 px-4 py-2 hover:bg-gray-50"
                  onClick={() => setDecision(null)}>Cancel</button>
                <button type="submit" className="rounded-lg bg-red-700 px-4 py-2 text-white hover:bg-red-800">
                  Confirm removal
                </button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

function RankingsView({ books, weights, onResults, onMedals, onPublish }: {
  books: ResultBook[]
  weights: MedalWeights
  onResults: () => void
  onMedals: () => void
  onPublish?: (snapshot: RankingSnapshot) => void
}) {
  const [published, setPublished] = useState(readPublishedRankings)
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (!event.key || event.key === rankingsKey) setPublished(readPublishedRankings())
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [])
  const [error, setError] = useState("")
  const { snapshot, complete, pending } = buildRankingSnapshot(books, weights)
  const fingerprint = (value: typeof snapshot) => JSON.stringify([value.awards, value.teams, value.weights])
  const current = published && fingerprint(snapshot) === fingerprint(published)
  function publish() {
    try {
      localStorage.setItem(rankingsKey, JSON.stringify(snapshot))
      setPublished(snapshot)
      onPublish?.(snapshot)
      setError("")
    } catch {
      setError("Could not save the rankings in this browser.")
    }
  }
  return (
    <div className="space-y-5">
      <SectionHeader title="Rankings" sub="Standings cover all eligible tournaments. Publishing rankings is separate from publishing match results." />
      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
        <h2 aria-live="polite" className="font-semibold text-zinc-900">{current ? "Rankings published" : published ? "Unpublished ranking changes" : "Rankings preview"}</h2>
        <p className="text-sm text-zinc-600">{complete} completed {complete === 1 ? "tournament" : "tournaments"} included.
          {pending > 0 && ` ${pending} awaiting completed results, resolved ties, or the competition date.`}
          {!books.length && " Record all results for a tournament to generate standings."}</p>
        <div className="flex flex-wrap gap-3">
          {!current && <button type="button" onClick={publish} disabled={!complete && !published}
            className="rounded-lg role-primary-bg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {published ? "Publish updated rankings" : "Publish rankings"}
          </button>}
          <button type="button" onClick={onResults} className="rounded-lg border px-4 py-2 text-sm">Competition Results</button>
          <button type="button" onClick={onMedals} className="rounded-lg border px-4 py-2 text-sm">Medal weights</button>
        </div>
        {published && <p className="text-sm text-zinc-600">Last publication {new Date(published.publishedAt).toLocaleString()}</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </section>
      <RankingBoard snapshot={snapshot} />
    </div>
  )
}

function TeamMedals({ team }: { team: Team }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm tabular-nums text-gray-800">
      <span><span aria-hidden="true">🥇</span><span className="sr-only">Gold </span>{team.gold}</span>
      <span><span aria-hidden="true">🥈</span><span className="sr-only">Silver </span>{team.silver}</span>
      <span><span aria-hidden="true">🥉</span><span className="sr-only">Bronze </span>{team.bronze}</span>
    </span>
  )
}

function TeamDetails({ team, registrations, onClose }: {
  team: Team
  registrations: Registration[]
  onClose: () => void
}) {
  const entries = registrations.filter(entry => entry.team === team.name)
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto rounded-2xl bg-white text-gray-900 [overflow-wrap:anywhere] sm:max-w-2xl">
        <div className="space-y-1 border-b border-gray-100 pb-4 pr-6">
          <DialogTitle className="text-xl font-bold">{team.name}</DialogTitle>
          <DialogDescription className="text-gray-600">{team.location || "Team profile"}</DialogDescription>
          {team.createdAt && (
            <p className="text-xs text-gray-500">
              Created {team.createdAt.toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}
            </p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 py-3 text-center min-[400px]:grid-cols-4">
          {[
            ["Athletes", team.athletes], ["Events", team.tournaments],
            ["Wins", team.wins], ["Losses", team.losses],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-gray-600">{label}</dt>
              <dd className="mt-1 text-lg font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold">Medals</span>
          <TeamMedals team={team} />
        </div>
        <section className="border-t border-gray-200 pt-4">
          <h3 className="mb-2 text-sm font-semibold">Coaching staff</h3>
          <StaffList team={team} />
          <p className="mt-3 text-xs text-gray-500">Assistant Coaches join through the coach application workflow and appear here after official approval.</p>
        </section>
        <section className="border-t border-gray-200 pt-4">
          <h3 className="mb-2 text-sm font-semibold">Athlete roster</h3>
          {!team.athletes && <p className="text-sm text-gray-500">No athletes yet.</p>}
          <Paginated count={rosterForTeam(team).length} filters={[team.id]}>{(start, end) => (
            <ul className="grid gap-2 sm:grid-cols-2">
              {rosterForTeam(team).slice(start, end).map(athlete => (
                <li key={athlete.id} className="rounded-lg border border-gray-100 bg-slate-50 p-3 text-sm">
                  <p className="font-medium">{athlete.name}</p>
                  <p className="text-xs text-gray-600">{athlete.athleteId}{athlete.division !== "—" && ` · ${athlete.division}`}</p>
                </li>
              ))}
            </ul>
          )}</Paginated>
        </section>
        <section className="border-t border-gray-200 pt-4">
          <h3 className="mb-2 text-sm font-semibold">Tournament registrations</h3>
          {entries.length === 0 && <p className="text-sm text-gray-500">No registrations yet.</p>}
          <Paginated count={entries.length} filters={[team.id]}>{(start, end) => (
            <ul className="divide-y divide-gray-100">
              {entries.slice(start, end).map(entry => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-medium">{entry.athleteName}</p>
                    <p className="mt-1 text-xs text-gray-600">{entry.tournament} · {entry.division}</p>
                  </div>
                  <StatusBadge status={entry.status} />
                </li>
              ))}
            </ul>
          )}</Paginated>
        </section>
      </DialogContent>
    </Dialog>
  )
}

function TeamsView({ teams, registrations }: {
  teams: Team[]
  registrations: Registration[]
}) {
  const [search, setSearch] = useState("")
  const [selectedId, setSelected] = useState<number | null>(null)
  const selected = teams.find(team => team.id === selectedId)
  const [notice, setNotice] = useState("")
  const query = search.trim().toLowerCase()
  const filtered = teams.filter(team =>
    [team.name, team.location, ...coachingStaff(team).map(coach => coach.name)]
      .some(value => value?.toLowerCase().includes(query))
  )

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">Teams</h1>
          <p className="mt-1 text-sm text-zinc-600">Browse team rosters, coaching staff, and competition records.</p>
        </div>
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-zinc-600">Teams are created by verified Head Coaches.</p>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <label className="relative block w-full max-w-md">
          <span className="sr-only">Search by team, coach, or location</span>
          <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
          <input type="search" value={search} onChange={event => { setSearch(event.target.value); setNotice("") }}
            placeholder="Search by team, coach, or location"
            className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none role-focus-border" />
        </label>
        <p className="text-sm text-zinc-600">{filtered.length} of {teams.length} teams</p>
      </div>
      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {filtered.length ? (
        <Paginated count={filtered.length} filters={[search]}>{(start, end) => (
          <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {filtered.slice(start, end).map(team => (
              <li key={team.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white">
                <div className="flex items-start gap-3 border-b border-gray-100 bg-slate-50 px-5 py-4">
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl role-primary-soft role-primary-text">
                    <Users className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold text-zinc-900">{team.name}</h2>
                    {team.location && <p className="mt-0.5 text-sm text-zinc-600">{team.location}</p>}
                  </div>
                </div>
                <div className="flex-1 space-y-4 p-5">
                  <div>
                    <p className="mb-1 text-xs font-semibold text-zinc-500">Coaching staff</p>
                    <StaffList team={team} />
                  </div>
                  <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4">
                    {([["Athletes", team.athletes], ["Events", team.tournaments], ["Wins", team.wins], ["Losses", team.losses]] as const)
                      .map(([label, value]) => <div key={label}>
                        <dt className="text-xs text-zinc-600">{label}</dt>
                        <dd className="mt-1 font-semibold tabular-nums text-zinc-900">{value}</dd>
                      </div>)}
                  </dl>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-3">
                  <TeamMedals team={team} />
                  <button type="button" onClick={() => setSelected(team.id)} aria-label={`View team details for ${team.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium role-primary-text hover:bg-gray-50">
                    View team <ChevronRight aria-hidden="true" className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}</Paginated>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-12 text-center text-sm">
          <p role="status" className="text-zinc-600">No teams match your search.</p>
          {search && <button type="button" onClick={() => setSearch("")} className="mt-3 font-medium role-primary-text hover:underline">Clear search</button>}
        </div>
      )}
      {selected && (
        <TeamDetails team={selected} registrations={registrations} onClose={() => setSelected(null)} />
      )}
    </div>
  )
}

type OfficialAlert = {
  id: string
  title: string
  detail: string
  destination: ViewId
  tournament?: string
}

const alertReadKey = "tkd-official-alerts-read"

function NotificationsView({ items, read, onOpen, onReadAll }: {
  items: OfficialAlert[]
  read: string[]
  onOpen: (item: OfficialAlert) => void
  onReadAll: () => void
}) {
  return (
    <div className="space-y-4">
      <SectionHeader title="Notifications" sub="Review items that need attention in the Official workspace."
        action={<button type="button" onClick={onReadAll} disabled={items.every((item) => read.includes(item.id))}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium disabled:opacity-50">Mark all as read</button>} />
      <Paginated count={items.length}>{(start, end) => (
        <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
          {items.length ? items.slice(start, end).map((item) => (
            <button type="button" key={item.id} onClick={() => onOpen(item)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50">
              <Bell aria-hidden="true" className="size-4 shrink-0 role-primary-text" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-zinc-900">{item.title}</span>
                <span className="block text-sm text-zinc-600">{item.detail}</span>
              </span>
              {!read.includes(item.id) && <span className="text-xs font-medium role-primary-text">Unread</span>}
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-zinc-500" />
            </button>
          )) : <p className="p-5 text-sm text-zinc-600">No items need attention right now.</p>}
        </div>
      )}</Paginated>
    </div>
  )
}

const officialAvatarMaxBytes = 5 * 1024 * 1024;
const officialAvatarTypes = new Set(["image/jpeg", "image/png"]);

function prepareOfficialAvatar(file: File) {
  if (!officialAvatarTypes.has(file.type) || !/\.(jpe?g|png)$/i.test(file.name)) {
    throw new Error("Use a JPG, JPEG, or PNG image.");
  }
  if (file.size > officialAvatarMaxBytes) throw new Error("Profile pictures must be 5 MB or smaller.");
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read. Try another file."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The image could not be previewed. Try another file."));
      image.onload = () => {
        const maxDimension = 512;
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) return reject(new Error("The image could not be processed. Try another file."));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.86));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function LegacySettingsView() {
  return (
    <div>
      <SectionHeader
        title="System Settings"
        sub="Configure system parameters and preferences"
      />
      <div className="space-y-4 max-w-2xl">
        {[
          {
            section: "Registration",
            fields: [
              {
                label: "Default registration deadline (days before event)",
                value: "14",
              },
              { label: "Max athletes per team per tournament", value: "20" },
            ],
          },
          {
            section: "Belt Promotion",
            fields: [
              { label: "Min. months in grade (colored belts)", value: "6" },
              { label: "Min. months in grade (black belts)", value: "12" },
              { label: "Min. competitions required (colored)", value: "2" },
              { label: "Min. competitions required (black belt)", value: "3" },
            ],
          },
          {
            section: "System",
            fields: [
              { label: "System name", value: systemName },
              { label: "Region", value: "Region V – Bicol" },
            ],
          },
        ].map((group) => (
          <div
            key={group.section}
            className="bg-white rounded-xl border border-gray-200 p-6"
          >
            <h3 className="font-semibold text-gray-800 mb-4 text-sm uppercase tracking-wide text-gray-500">
              {group.section}
            </h3>
            <div className="space-y-3">
              {group.fields.map((f) => (
                <div
                  key={f.label}
                  className="flex items-center justify-between gap-4"
                >
                  <label className="text-sm text-gray-700 flex-1">
                    {f.label}
                  </label>
                  <input
                    defaultValue={f.value}
                    className="w-40 px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none role-focus-border text-right"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="flex justify-end">
          <button className="px-5 py-2 role-primary-bg role-primary-bg-hover text-white rounded-lg text-sm font-medium transition-colors">
            Save Changes
          </button>
        </div>
      </div>
    </div>
  )
}

type OfficialSettings = {
  registrationDeadline: number;
  maxAthletes: number;
  rings: number;
  kyorugiMinutes: number;
  poomsaeMinutes: number;
  coloredMonths: number;
  blackMonths: number;
  coloredCompetitions: number;
  blackCompetitions: number;
  systemName: string;
  region: string;
  registrationAlerts: boolean;
  coachAlerts: boolean;
  scheduleAlerts: boolean;
};

const defaultOfficialSettings: OfficialSettings = {
  registrationDeadline: 14, maxAthletes: 20, rings: 4, kyorugiMinutes: 3, poomsaeMinutes: 5,
  coloredMonths: 6, blackMonths: 12, coloredCompetitions: 2, blackCompetitions: 3,
  systemName, region: "Region V \u2013 Bicol",
  registrationAlerts: true, coachAlerts: true, scheduleAlerts: true,
};

function readOfficialSettings(): OfficialSettings {
  try {
    const saved = JSON.parse(localStorage.getItem("tkd-region-v-official-settings") ?? "null");
    if (saved?.systemName === "TKD Region V RTMS") saved.systemName = systemName;
    return saved ? { ...defaultOfficialSettings, ...saved } : defaultOfficialSettings;
  } catch {
    return defaultOfficialSettings;
  }
}

function OfficialProfileView({ user, avatarUrl }: { user: AuthUser; avatarUrl?: string }) {
  const name = user.name || user.email;
  return (
    <div className="max-w-4xl space-y-4">
      <SectionHeader title="Official Profile" sub="Your identity in the Tournament Official workspace." />
      <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <OfficialAvatar name={name} src={avatarUrl} size="md" />
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-gray-900">{name}</h2>
            <p className="mt-1 break-all text-sm text-gray-600">{user.email}</p>
            <p className="mt-2 inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">Tournament Official</p>
          </div>
        </div>
        <p className="mt-5 border-t border-gray-100 pt-4 text-sm text-gray-600">This profile identifies the official who creates tournaments, manages registrations, publishes schedules, and records competition results.</p>
      </section>
    </div>
  );
}

function SettingsView({ email, officialName, avatarUrl, onAvatarChange }: {
  email: string;
  officialName: string;
  avatarUrl?: string;
  onAvatarChange: () => void;
}) {
  const [settings, setSettings] = useState<OfficialSettings>(readOfficialSettings);
  const [notice, setNotice] = useState("");
  const [savedAvatar, setSavedAvatar] = useState(avatarUrl);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState("");
  const [avatarError, setAvatarError] = useState("");
  function update<K extends keyof OfficialSettings>(key: K, value: OfficialSettings[K]) {
    setSettings(current => ({ ...current, [key]: value }));
    setNotice("");
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      localStorage.setItem("tkd-region-v-official-settings", JSON.stringify(settings));
      onAvatarChange();
      setNotice("System settings saved for this browser preview.");
    } catch {
      setNotice("Could not save settings. Check browser storage and try again.");
    }
  }
  function reset() {
    setSettings(defaultOfficialSettings);
    setNotice("Default settings restored. Select Save changes to keep them.");
  }
  async function uploadAvatar(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarBusy(true);
    setAvatarMessage("");
    setAvatarError("");
    try {
      const dataUrl = await prepareOfficialAvatar(file);
      const updated = saveOfficialProfileAvatar(email, dataUrl);
      setSavedAvatar(updated.avatarDataUrl);
      onAvatarChange();
      setAvatarMessage("Profile picture updated.");
    } catch (failure) {
      setAvatarError(failure instanceof Error ? failure.message : "Profile picture could not be saved.");
    } finally {
      setAvatarBusy(false);
    }
  }
  function removeAvatar() {
    if (!savedAvatar) return;
    setAvatarBusy(true);
    setAvatarMessage("");
    setAvatarError("");
    try {
      const updated = removeOfficialProfileAvatar(email);
      setSavedAvatar(updated.avatarDataUrl);
      onAvatarChange();
      setAvatarMessage("Profile picture removed. Your default avatar is now shown.");
    } catch (failure) {
      setAvatarError(failure instanceof Error ? failure.message : "Profile picture could not be removed.");
    } finally {
      setAvatarBusy(false);
    }
  }
  const numberField = (label: string, key: keyof OfficialSettings, min = 1, max = 999) => (
    <label className="flex flex-col gap-1.5 text-sm text-gray-700 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span>{label}</span>
      <input aria-label={label} type="number" min={min} max={max} value={settings[key] as number}
        onChange={event => update(key, Number(event.target.value) || min)}
        className="w-full rounded-lg border border-gray-200 px-3 py-2 text-center text-sm focus:outline-none role-focus-border sm:w-28" />
    </label>
  );
  return (
    <div className="max-w-4xl">
      <SectionHeader title="System Settings" sub="Manage official defaults and notification preferences for this browser preview." />
      <form onSubmit={save} className="space-y-4">
        <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            <OfficialAvatar name={officialName} src={savedAvatar} size="md" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-gray-900">Profile picture</h2>
              <p className="mt-1 text-sm text-gray-500">Shown on your Official Profile, dashboard, navigation, and tournament management pages.</p>
              <p className="mt-1 text-xs text-gray-500">JPG, JPEG, or PNG · maximum 5 MB</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className={`inline-flex cursor-pointer items-center rounded-lg role-primary-bg role-primary-bg-hover px-3 py-2 text-sm font-semibold text-white ${avatarBusy ? "pointer-events-none opacity-60" : ""}`}>
                  {savedAvatar ? "Change picture" : "Upload picture"}
                  <input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" className="sr-only" disabled={avatarBusy} onChange={uploadAvatar} />
                </label>
                {savedAvatar && <button type="button" onClick={removeAvatar} disabled={avatarBusy} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-gray-50 disabled:opacity-60">Remove picture</button>}
              </div>
              {avatarMessage && <p role="status" className="mt-2 text-sm text-emerald-700">{avatarMessage}</p>}
              {avatarError && <p role="alert" className="mt-2 text-sm text-red-700">{avatarError}</p>}
            </div>
          </div>
        </section>
        <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="mb-4"><h2 className="font-semibold text-gray-900">Competition defaults</h2><p className="mt-1 text-sm text-gray-500">Reference values for planning. Set actual times and mat counts in Match Schedule.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {numberField("Registration deadline (days before event)", "registrationDeadline", 1, 365)}
            {numberField("Maximum athletes per team", "maxAthletes", 1, 999)}
            {numberField("Available rings or mats", "rings", 1, 50)}
            {numberField("Kyorugi minutes per bout", "kyorugiMinutes", 1, 60)}
            {numberField("Poomsae minutes per entry", "poomsaeMinutes", 1, 60)}
          </div>
        </section>
        <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="mb-4"><h2 className="font-semibold text-gray-900">Belt promotion requirements</h2><p className="mt-1 text-sm text-gray-500">Reference thresholds for eligibility review. Officials can still review each submitted credential.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {numberField("Minimum months for colored belts", "coloredMonths", 0, 120)}
            {numberField("Minimum months for black belts", "blackMonths", 0, 120)}
            {numberField("Required competitions (colored belts)", "coloredCompetitions", 0, 50)}
            {numberField("Required competitions (black belts)", "blackCompetitions", 0, 50)}
          </div>
        </section>
        <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="mb-4"><h2 className="font-semibold text-gray-900">System identity</h2><p className="mt-1 text-sm text-gray-500">These saved reference fields do not change the TaekFlow name or logo.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-gray-700">System name<input value={settings.systemName} onChange={event => update("systemName", event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none role-focus-border" /></label>
            <label className="text-sm text-gray-700">Region<input value={settings.region} onChange={event => update("region", event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none role-focus-border" /></label>
          </div>
        </section>
        <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="mb-4"><h2 className="font-semibold text-gray-900">Official notifications</h2><p className="mt-1 text-sm text-gray-500">Choose which alerts appear in Notifications. Pending items remain available on their pages.</p></div>
          <div className="divide-y divide-gray-100">
            {([["registrationAlerts", "Athlete registrations", "New entries submitted by coaches."], ["coachAlerts", "Coach verification updates", "Application reviews and credential corrections."], ["scheduleAlerts", "Schedule and calendar alerts", "Conflicts, publication changes, and schedule updates."]] as const).map(([key, label, detail]) => <label key={key} className="flex cursor-pointer items-start gap-3 py-3 first:pt-0 last:pb-0">
              <input type="checkbox" checked={settings[key]} onChange={event => update(key, event.target.checked)} className="mt-1 size-4 role-accent" />
              <span><span className="block text-sm font-medium text-gray-800">{label}</span><span className="block text-xs text-gray-500">{detail}</span></span>
            </label>)}
          </div>
        </section>
        {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={reset} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-gray-50">Restore defaults</button><button type="submit" className="rounded-lg role-primary-bg role-primary-bg-hover px-5 py-2 text-sm font-semibold text-white">Save changes</button></div>
      </form>
    </div>
  );
}

function PlaceholderView({
  title,
  description,
  icon: Icon,
}: {
  title: string
  description: string
  icon: any
}) {
  return (
    <div>
      <SectionHeader title={title} sub={description} />
      <div className="bg-white rounded-xl border border-gray-200 py-24 flex flex-col items-center text-center">
        <div className="w-14 h-14 role-primary-muted rounded-2xl flex items-center justify-center mb-4">
          <Icon className="w-7 h-7 role-primary-text" />
        </div>
        <p className="text-gray-700 font-medium mb-1">{title}</p>
        <p className="text-gray-400 text-sm max-w-xs">{description}</p>
        <p className="role-primary-text text-xs mt-3 font-medium">
          Feature available in full implementation
        </p>
      </div>
    </div>
  )
}

// ─── Nav config ──────────────────────────────────────────────────────────────

type ViewId = "overview" | "tournaments" | "registrations" | "coaches" | "teams" | "users" | "calendar" | "brackets" | "schedule" | "results" | "rankings" | "medals" | "promotions" | "reports" | "notifications" | "profile" | "settings"

const navGroups = [
  {
    label: null,
    items: [
      { id: "overview" as ViewId, label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Management",
    items: [
      { id: "tournaments" as ViewId, label: "Tournaments", icon: Trophy },
      {
        id: "registrations" as ViewId,
        label: "Athlete Registrations",
        icon: ClipboardList,
      },
      { id: "coaches" as ViewId, label: "Coaches", icon: UserCheck },
      { id: "teams" as ViewId, label: "Teams", icon: Users },
      { id: "promotions" as ViewId, label: "Belt Promotions", icon: Award },
    ],
  },
  {
    label: "Competition",
    items: [
      { id: "calendar" as ViewId, label: "Event Calendar", icon: Calendar },
      { id: "brackets" as ViewId, label: "Bracket Management", icon: GitBranch },
      { id: "schedule" as ViewId, label: "Match Schedule", icon: Calendar },
      { id: "results" as ViewId, label: "Competition Results", icon: CheckSquare },
    ],
  },
  {
    label: "Analysis",
    items: [
      { id: "rankings" as ViewId, label: "Rankings", icon: BarChart2 },
      { id: "medals" as ViewId, label: "Medal Tally", icon: Medal },
      { id: "reports" as ViewId, label: "Reports", icon: FileText },
    ],
  },
  {
    label: "System",
    items: [
      { id: "profile" as ViewId, label: "Official Profile", icon: UserCheck },
      { id: "notifications" as ViewId, label: "Notifications", icon: Bell },
      { id: "settings" as ViewId, label: "System Settings", icon: Settings },
    ],
  },
]

// ─── Main Component ──────────────────────────────────────────────────────────

interface OfficialDashboardProps {
  teams: Team[]
  onSaveTeam: (team: Team) => void
  applications: CoachApplication[]
  setApplications: (applications: CoachApplication[]) => void
  user: AuthUser
  onLogout: () => void
  onRoleSwitch?: (role: UserRole) => void
  onCoachDecision?: (application: CoachApplication, decision: "Under Review" | "Requires Correction" | "Approved" | "Rejected", remarks: string) => Promise<{ application: CoachApplication; team?: Team; teamAction?: string }>
  onTournamentSave?: (tournament: Tournament, isNew: boolean) => Promise<Tournament>
}

export function OfficialDashboard({
  teams: assignedTeams,
  onSaveTeam,
  applications,
  setApplications,
  user,
  onLogout,
  onRoleSwitch,
  onCoachDecision,
  onTournamentSave,
}: OfficialDashboardProps) {
  const [activeView, setActiveView] = useState<ViewId>("overview")
  const content = useRef<HTMLElement>(null)
  const activeGroup = navGroups.find(group => group.items.some(item => item.id === activeView))
  const activePage = activeGroup?.items.find(item => item.id === activeView)?.label
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set<string>(),
  )
  const { tournaments: catalog, setTournaments } = useTournamentCatalog()
  const [drawSettings, setDrawSettings] = useState(() => readScheduleData<TournamentDrawSettings>(drawSettingsKey))
  const [drafts, setDrafts] = useState(() => readScheduleData<ScheduleDraft>(draftScheduleKey))
  const [competitionTournament, setCompetitionTournament] = useState("")
  const [competitionEvent, setCompetitionEvent] = useState<"Kyorugi" | "Poomsae">()
  const [initialTournament, setInitialTournament] = useState("")
  const [, setAvatarVersion] = useState(0)
  const apiCompetitionEnabled = Boolean(user.apiRoles?.some(role => role === "OFFICIAL" || role === "SYSTEM_ADMIN"))

  function persistCompetitionArtifact(tournamentId: string, kind: Parameters<typeof saveCompetitionArtifactApi>[1], payload: Record<string, unknown>) {
    if (!apiCompetitionEnabled) return
    void saveCompetitionArtifactApi(tournamentId, kind, payload).catch(() => {
      // The browser preview remains the source of truth if the API is unavailable.
    })
  }

  function removeCompetitionArtifact(tournamentId: string, kind: Parameters<typeof deleteCompetitionArtifactApi>[1]) {
    if (!apiCompetitionEnabled) return
    void deleteCompetitionArtifactApi(tournamentId, kind).catch(() => undefined)
  }

  function persistScopedArtifact(scopeKey: string, kind: Parameters<typeof saveScopedCompetitionArtifactApi>[1], payload: Record<string, unknown>) {
    if (!apiCompetitionEnabled) return
    void saveScopedCompetitionArtifactApi(scopeKey, kind, payload).catch(() => {
      // Keep the local publication available when the API is temporarily offline.
    })
  }

  function saveDraw(id: string, division: string, settings: DivisionDrawSettings) {
    if (readScheduleData<ResultBook>(resultsKey)[id]) throw new Error("Results have already been recorded for this draw.")
    const next = readScheduleData<TournamentDrawSettings>(drawSettingsKey)
    next[id] = { ...next[id], [division]: settings }
    localStorage.setItem(drawSettingsKey, JSON.stringify(next))
    setDrawSettings(next)
    persistCompetitionArtifact(id, "DRAW", { settings: next[id] })
  }

  const [resultBooks, setResultBooks] = useState(() => readScheduleData<ResultBook>(resultsKey))
  const [medalWeights, setMedalWeights] = useState(() => {
    const saved = readScheduleData<number>("tkd-medal-weights")
    return {
      gold: Number.isFinite(saved.gold) && saved.gold >= 0 ? saved.gold : defaultMedalWeights.gold,
      silver: Number.isFinite(saved.silver) && saved.silver >= 0 ? saved.silver : defaultMedalWeights.silver,
      bronze: Number.isFinite(saved.bronze) && saved.bronze >= 0 ? saved.bronze : defaultMedalWeights.bronze,
    }
  })
  const books = Object.values(resultBooks)
  const teams = teamRecords(assignedTeams, books)

  function saveResults(id: string, book: ResultBook, prior?: ResultBook) {
    const next = readScheduleData<ResultBook>(resultsKey)
    if (JSON.stringify(next[id]) !== JSON.stringify(prior)) {
      throw new Error("Results changed in another tab. Refresh the dashboard before saving.")
    }
    if (Object.keys(book.outcomes).length) next[id] = book
    else delete next[id]
    localStorage.setItem(resultsKey, JSON.stringify(next))
    setResultBooks(next)
    if (Object.keys(book.outcomes).length) persistCompetitionArtifact(id, "RESULT_BOOK", { book })
    else removeCompetitionArtifact(id, "RESULT_BOOK")
  }

  const [registrations, setRegistrations] = useState(readTournamentRegistrations)
  const apiRegistrationsEnabled = Boolean(user.apiRoles?.some(role => role === "OFFICIAL" || role === "SYSTEM_ADMIN"))
  const tournaments = catalog.map(item => participation(item, registrations))
  const pendingCoaches = applications.filter(isPendingCoach).length

  const email = user.email.trim().toLowerCase()
  const avatarUrl = readOfficialProfile(email)?.avatarDataUrl
  const ownTeams = new Set([
    ...teams.filter(team => coachingStaff(team).some(coach => coach.email === email)).map(team => team.name),
    ...applications.filter(app => app.email.trim().toLowerCase() === email).map(app => app.teamName),
  ].map(team => team.trim().toLowerCase()))

  const [readByOfficial, setReadByOfficial] = useState(() => readScheduleData<string[]>(alertReadKey))
  const [remoteNotifications, setRemoteNotifications] = useState<ApiNotification[]>([])
  useEffect(() => {
    if (!apiRegistrationsEnabled) return
    let mounted = true
    listOfficialRegistrationsApi().then(next => {
      if (mounted) setRegistrations(next)
    }).catch(() => {
      // Keep the existing browser preview if the API is unavailable.
    })
    return () => { mounted = false }
  }, [apiRegistrationsEnabled, user.email])
  useEffect(() => {
    if (!apiCompetitionEnabled) {
      setRemoteNotifications([])
      return
    }
    let mounted = true
    listNotificationsApi().then(items => { if (mounted) setRemoteNotifications(items) }).catch(() => { if (mounted) setRemoteNotifications([]) })
    return () => { mounted = false }
  }, [apiCompetitionEnabled, user.email])
  useEffect(() => {
    if (!apiCompetitionEnabled) return
    let mounted = true
    listCompetitionArtifactsApi().then(artifacts => {
      if (!mounted || !artifacts.length) return
      const nextDraws = readScheduleData<TournamentDrawSettings>(drawSettingsKey)
      const nextDrafts = readScheduleData<ScheduleDraft>(draftScheduleKey)
      const nextResults = readScheduleData<ResultBook>(resultsKey)
      for (const artifact of artifacts) {
        const payload = artifact.payload as Record<string, unknown>
        if (artifact.kind === "DRAW" && payload.settings) nextDraws[artifact.scopeKey] = payload.settings as TournamentDrawSettings
        if (artifact.kind === "SCHEDULE_DRAFT" && payload.draft) nextDrafts[artifact.scopeKey] = payload.draft as ScheduleDraft
        if (artifact.kind === "RESULT_BOOK" && payload.book) nextResults[artifact.scopeKey] = payload.book as ResultBook
        if (artifact.kind === "SCHEDULE_PUBLICATION" && payload.schedule) {
          const published = readScheduleData<Record<string, unknown>>(publishedScheduleKey)
          published[artifact.scopeKey] = payload.schedule as Record<string, unknown>
          localStorage.setItem(publishedScheduleKey, JSON.stringify(published))
        }
        if (artifact.kind === "RESULT_PUBLICATION" && payload.publication) {
          const published = readScheduleData<Record<string, unknown>>(resultsPublicationKey)
          published[artifact.scopeKey] = payload.publication as Record<string, unknown>
          localStorage.setItem(resultsPublicationKey, JSON.stringify(published))
        }
        if (artifact.kind === "RANKING_PUBLICATION" && payload.snapshot) {
          localStorage.setItem(rankingsKey, JSON.stringify(payload.snapshot))
        }
        if (artifact.kind === "MEDAL_PUBLICATION" && payload.snapshot) {
          const published = readScheduleData<Record<string, unknown>>(medalTalliesKey)
          published[artifact.scopeKey] = payload.snapshot as Record<string, unknown>
          localStorage.setItem(medalTalliesKey, JSON.stringify(published))
        }
        if (artifact.kind === "REPORT_PUBLICATION" && payload.report) {
          const published = readScheduleData<Record<string, unknown>>(reportsKey)
          published[artifact.scopeKey] = payload
          localStorage.setItem(reportsKey, JSON.stringify(published))
        }
      }
      localStorage.setItem(drawSettingsKey, JSON.stringify(nextDraws))
      localStorage.setItem(draftScheduleKey, JSON.stringify(nextDrafts))
      localStorage.setItem(resultsKey, JSON.stringify(nextResults))
      if (mounted) {
        setDrawSettings(nextDraws)
        setDrafts(nextDrafts)
        setResultBooks(nextResults)
      }
    }).catch(() => undefined)
    return () => { mounted = false }
  }, [apiCompetitionEnabled])
  useEffect(() => {
    function sync({ key }: StorageEvent) {
      if (!apiRegistrationsEnabled && (!key || key === registrationStorageKey)) setRegistrations(readTournamentRegistrations())
      if (!key || key === drawSettingsKey) setDrawSettings(readScheduleData<TournamentDrawSettings>(drawSettingsKey))
      if (!key || key === draftScheduleKey) setDrafts(readScheduleData<ScheduleDraft>(draftScheduleKey))
      if (!key || key === resultsKey) setResultBooks(readScheduleData<ResultBook>(resultsKey))
      if (!key || key === alertReadKey) setReadByOfficial(readScheduleData<string[]>(alertReadKey))
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [apiRegistrationsEnabled])
  const readAlerts = readByOfficial[email] ?? []
  const preferences = readOfficialSettings()
  const localAlerts: OfficialAlert[] = [
    ...applications.filter(item => preferences.coachAlerts && isPendingCoach(item) && item.status !== "Requires Correction").map((item): OfficialAlert => ({
      id: JSON.stringify(["coach", item.id, item.updatedAt]), title: "Coach application awaiting review",
      detail: item.teamName, destination: "coaches",
    })),
    ...registrations.filter((item) => preferences.registrationAlerts && item.status === "approved" && !item.reviewedBy && tournaments.some(t => (t.registrationName ?? t.name) === item.tournament && t.status === "Registration Open")).map((item): OfficialAlert => ({
      id: JSON.stringify(["registration", item.id, item.submittedAt]), title: "Athlete registered",
      detail: `${item.athleteName} for ${item.tournament}`, destination: "registrations",
      tournament: tournaments.find(t => (t.registrationName ?? t.name) === item.tournament)?.id,
    })),
    ...Object.values(readBeltRecords()).flatMap((record): OfficialAlert[] => {
      const pending = pendingApplication(record)
      return pending ? [{
        id: JSON.stringify(["promotion", record.athlete.key, pending.submitted.at]), title: "Belt promotion awaiting decision",
        detail: pending.event ? `${record.athlete.name} for ${pending.event.name}` : record.athlete.name, destination: "promotions",
      }] : []
    }),
    ...tournaments.flatMap((item): OfficialAlert[] => {
      if (!preferences.scheduleAlerts) return []
      const conflicts = calendarConflicts(item, tournaments)
      return conflicts.length ? [{
        id: JSON.stringify(["calendar", item.id, item.date, conflicts.sort()]), title: "Tournament scheduling conflict",
        detail: item.name, destination: "calendar", tournament: item.id,
      }] : []
    }),
  ]
  const remoteAlerts: OfficialAlert[] = remoteNotifications.map(item => ({
    id: `api:${item.id}`,
    title: item.title,
    detail: item.message,
    destination: item.link?.includes("coach") ? "coaches" : item.link?.includes("registration") ? "registrations" : item.link?.includes("promotion") ? "promotions" : item.link?.includes("calendar") ? "calendar" : "overview",
  }))
  const alerts = [...remoteAlerts, ...localAlerts]
  const readAlertIds = new Set([...readAlerts, ...remoteNotifications.filter(item => item.read).map(item => `api:${item.id}`)])
  const unreadAlerts = alerts.filter((item) => !readAlertIds.has(item.id)).length

  function markAlertsRead(ids: string[]) {
    const latest = readScheduleData<string[]>(alertReadKey)
    const next = { ...latest, [email]: [...new Set([...(latest[email] ?? []), ...readAlerts, ...ids])] }
    setReadByOfficial(next)
    try { localStorage.setItem(alertReadKey, JSON.stringify(next)) } catch { /* Keep reads in the current session. */ }
    ids.filter(id => id.startsWith("api:")).forEach(id => { void markNotificationReadApi(id.slice(4)) })
    if (remoteNotifications.length && ids.length >= alerts.length) void markAllNotificationsReadApi()
  }

  const badgeCount: Partial<Record<ViewId, number>> = {
    notifications: unreadAlerts,
    promotions: alerts.filter(item => item.destination === "promotions").length,
    coaches: pendingCoaches,
  }

  const navigate = (id: ViewId, tournamentId = "") => {
    setInitialTournament(tournamentId)
    if (id === "schedule" || id === "brackets" || id === "results") setDrafts(readScheduleData<ScheduleDraft>(draftScheduleKey))
    setActiveView(id)
    const group = navGroups.find(group => group.items.some(item => item.id === id))?.label
    if (group && collapsedGroups.has(group)) toggleGroup(group)
    content.current?.scrollTo(0, 0)
    setSidebarOpen(false)
  }

  const toggleGroup = (label: string) => {
    setCollapsedGroups((current) => {
      const next = new Set(current)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  const navigation = (
    <>
      <div className="flex h-16 shrink-0 items-center border-b border-zinc-800 px-5">
        <Brand inverse subtitle="Official Dashboard" />
      </div>
      <nav aria-label="Official navigation" className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {navGroups.map((group, gi) => (
          <div key={gi}>
            {group.label && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label!)}
                  aria-expanded={!collapsedGroups.has(group.label)}
                  className="mb-1.5 flex w-full items-center justify-between rounded-md px-3 py-1 text-left text-xs font-semibold uppercase tracking-wider text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
                >
                  <span>{group.label}</span>
                  <ChevronRight
                    className={`size-3.5 transition-transform ${
                      collapsedGroups.has(group.label) ? "" : "rotate-90"
                    }`}
                  />
                </button>
              )}
            {!collapsedGroups.has(group.label ?? "") &&
              group.items.map((item) => {
              const Icon = item.icon
              const active = activeView === item.id
              const badge = badgeCount[item.id]
              return (
                <button
                  key={item.id}
                  aria-current={active ? "page" : undefined}
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                    active
                      ? "role-sidebar-active font-medium"
                      : "text-zinc-300 hover:text-white hover:bg-zinc-800"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "role-sidebar-text" : ""
                    }`}
                  />
                  <span className="flex-1 text-left">{item.label}</span>
                  {badge != null && badge > 0 && (
                    <span className="role-primary-bg text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                      {badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </nav>
    </>
  )

  function openCompetition(view: "brackets" | "schedule" | "results", id: string, event?: "Kyorugi" | "Poomsae") {
    setCompetitionTournament(id)
    setCompetitionEvent(event)
    navigate(view)
  }

  function renderCompetition(step: "brackets" | "schedule" | "results") {
    const choices = new Map(tournaments.map((item) => [item.id, item.name]))
    for (const [id, book] of Object.entries(resultBooks)) {
      if (!choices.has(id)) choices.set(id, book.tournament)
    }
    const id = choices.has(competitionTournament) ? competitionTournament : choices.keys().next().value ?? ""
    const page = {
      brackets: { title: "Bracket Management", description: "Set Kyorugi seeds or generate a Poomsae performance order." },
      schedule: { title: "Match Schedule", description: "Assign times and areas, then publish the schedule." },
      results: { title: "Competition Results", description: "Record Kyorugi outcomes and official Poomsae scores." },
    }[step]
    const selectedTournament = tournaments.find((item) => item.id === id)
    const selectedDraw = resultBooks[id]?.drawSettings ?? drawSettings[id]
    const scheduleDraft = drafts[id]
    const resultBook = resultBooks[id]
    const entries = registrations.filter(entry => entry.tournament === (selectedTournament?.registrationName ?? selectedTournament?.name))
    const approved = resultBook?.athletes ?? entries.filter(entry => entry.status === "approved")
    const { eligible } = scheduleDivisions(approved)
    const saved = eligible.filter(division => selectedDraw?.[division]).length
    const stale = scheduleDraft && selectedTournament && scheduleDraft.source !== scheduleSource(entries, selectedTournament, selectedDraw)
    const scheduled = resultBook?.activities.length ?? (stale ? 0 : scheduleDraft?.activities.length ?? 0)
    const recorded = Object.keys(resultBook?.outcomes ?? {}).length
    const workflowSteps = [
      { id: "brackets" as const, label: "Draws", detail: resultBook ? "Locked" : eligible.length ? `${saved}/${eligible.length} saved` : "Not ready" },
      { id: "schedule" as const, label: "Schedule", detail: stale ? "Needs review" : scheduled ? `${scheduled} activities` : "No draft" },
      { id: "results" as const, label: "Results", detail: scheduled ? `${recorded}/${scheduled} recorded` : "No results" },
    ]
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">{page.title}</h1>
          <p className="mt-1 text-sm text-zinc-500">{page.description}</p>
        </div>
        <section className="rounded-xl border border-gray-200 bg-white p-3 sm:p-4 print:hidden">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="block min-w-0 max-w-full flex-[1_1_20rem] text-sm font-semibold text-zinc-700">Tournament
              <select className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900"
                value={id} disabled={!choices.size} onChange={event => openCompetition(step, event.target.value)}>
                {!choices.size && <option value="">No tournaments</option>}
                {[...choices].map(([key, name]) => <option value={key} key={key}>{name}</option>)}
              </select>
            </label>
            {selectedTournament && <div className="min-w-0 flex-[1_1_20rem] text-sm text-zinc-600">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selectedTournament.status} />
                <span>{tournamentDates(selectedTournament)}</span>
              </div>
              <p className="mt-1">{[formats(selectedTournament), selectedTournament.venue].filter(Boolean).join(" · ")}</p>
            </div>}
          </div>
          {id && <nav aria-label="Competition workflow" className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-3">
            {workflowSteps.map((item, index) => <button key={item.id} type="button"
              aria-current={step === item.id ? "step" : undefined}
              onClick={() => openCompetition(item.id, id)}
              className={`flex items-center justify-center gap-3 rounded-lg border px-1 py-2 text-center sm:justify-start sm:px-3 sm:text-left ${step === item.id
                ? "border-blue-700 bg-blue-700 text-white"
                : "border-gray-200 text-zinc-800 hover:bg-blue-50"}`}>
              <span className="hidden size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold sm:flex">{index + 1}</span>
              <span><span className="block text-sm font-semibold">{item.label}</span>
                <span className={`block text-xs ${step === item.id ? "text-blue-50" : "text-zinc-600"}`}>{item.detail}</span>
              </span>
            </button>)}
          </nav>}
        </section>
        {!id ? (
          <button className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold"
            onClick={() => navigate("tournaments")}>Open Tournament Management</button>
        ) : step === "brackets" ? (
          <BracketGenerator key={id} tournamentId={id} registrations={registrations} tournaments={tournaments}
            books={resultBooks} drawSettings={drawSettings} onSave={saveDraw}
            onRegistrations={() => navigate("registrations", id)}
            onSchedule={(key) => openCompetition("schedule", key)}
            onResults={(key, event) => openCompetition("results", key, event)} />
        ) : step === "schedule" ? (
          <MatchScheduleView key={id} tournamentId={id} registrations={registrations} tournaments={tournaments}
            drawSettings={drawSettings} recordedSource={resultBook?.source} draft={scheduleDraft}
            onSaved={(next) => {
              setDrafts(next)
              if (next[id]) persistCompetitionArtifact(id, "SCHEDULE_DRAFT", { draft: next[id] })
            }}
            onPublished={(tournamentId, publication) => persistCompetitionArtifact(tournamentId, "SCHEDULE_PUBLICATION", { schedule: publication })}
            onDraw={() => openCompetition("brackets", id)} onResults={() => openCompetition("results", id)} />
        ) : (
          <MatchResultsView key={id} tournamentId={id} tournaments={tournaments} registrations={registrations} draft={scheduleDraft}
            books={resultBooks} official={user.name || user.email} onSave={saveResults} drawSettings={drawSettings}
            initialEvent={competitionEvent} onSchedule={() => openCompetition("schedule", id)}
            onPublished={(tournamentId, publication) => persistCompetitionArtifact(tournamentId, "RESULT_PUBLICATION", { publication })} />
        )}
        {id && step === "results" && <div className="flex flex-wrap gap-3 text-sm font-semibold">
          <button className="rounded-lg border bg-white px-4 py-2 hover:bg-blue-50" onClick={() => { setCompetitionTournament(id); navigate("medals") }}>Medal tally</button>
          <button className="rounded-lg border bg-white px-4 py-2 hover:bg-blue-50" onClick={() => navigate("rankings")}>Review rankings</button>
          <button className="rounded-lg border bg-white px-4 py-2 hover:bg-blue-50" onClick={() => navigate("reports", id)}>Tournament reports</button>
        </div>}
      </div>
    )
  }

  const renderView = () => {
    switch (activeView) {
      case "overview":
        return (
          <OverviewView
            verifiedCount={teamCoaches(applications).size}
            teams={teams} tournaments={tournaments} registrations={registrations} books={resultBooks} draws={drawSettings}
            pendingCoaches={pendingCoaches}
            onNavigate={navigate}
            onDraw={id => openCompetition("brackets", id)}
          />
        )
      case "tournaments":
        return <TournamentsView user={user} tournaments={tournaments} setTournaments={setTournaments} initialTournament={initialTournament}
          onDraw={id => openCompetition("brackets", id)}
          onCalendar={(id) => navigate("calendar", id)} onTournamentSave={onTournamentSave} />
      case "registrations":
        return (
          <RegistrationsView
            regs={registrations}
            tournaments={tournaments}
            initialTournament={initialTournament}
            onDraw={id => openCompetition("brackets", id)}
            ownTeams={ownTeams}

            books={resultBooks}
            onRemove={async (id, entry, reason) => {
              if (apiRegistrationsEnabled && entry.apiId) {
                const updated = await removeTournamentRegistrationApi(entry.apiId, reason)
                setRegistrations(current => current.map(item => item.apiId === entry.apiId ? updated : item))
              } else {
                setRegistrations(removeTournamentRegistration(id, entry, user.name || user.email, reason, ownTeams))
              }
              setDrafts(readScheduleData<ScheduleDraft>(draftScheduleKey))
              setDrawSettings(readScheduleData<TournamentDrawSettings>(drawSettingsKey))
            }}
          />
        )
      case "coaches":
        return <CoachVerificationView actor={user} teams={teams} applications={applications} onChange={setApplications} onSaveTeam={onSaveTeam} onDecision={onCoachDecision} />
      case "brackets":
      case "schedule":
      case "results":
        return renderCompetition(activeView)
      case "calendar":
        return <EventCalendar audience="official" initialTournament={initialTournament}
          onTournament={(id) => navigate("tournaments", id)}
          onSchedule={(id) => openCompetition("schedule", id)} />
      case "rankings":
        return <RankingsView books={books} weights={medalWeights} onResults={() => navigate("results")} onMedals={() => navigate("medals")}
          onPublish={(snapshot) => persistScopedArtifact("rankings:season", "RANKING_PUBLICATION", { snapshot })} />
      case "medals":
        return <MedalTallyView books={resultBooks} tournaments={tournaments} weights={medalWeights}
          initialTournament={competitionTournament}
          onResults={(id) => openCompetition("results", id)}
          onRankings={() => navigate("rankings")}
          onPublish={(snapshot) => {
            const scope = `medals:${snapshot.tournamentId || "all"}`
            persistScopedArtifact(scope, "MEDAL_PUBLICATION", { snapshot })
            const published = readScheduleData<Record<string, unknown>>(medalTalliesKey)
            published[scope] = snapshot
            localStorage.setItem(medalTalliesKey, JSON.stringify(published))
          }}
          onWeights={(weights) => {
            localStorage.setItem("tkd-medal-weights", JSON.stringify(weights))
            setMedalWeights(weights)
          }} />
      case "promotions":
        return <OfficialBeltPromotions teams={teams} official={user.email} books={books} />
      case "teams":
        return (
          <TeamsView
            teams={teams}
            registrations={registrations}
          />
        )
      case "reports":
        return <OfficialReports initialTournament={initialTournament} tournaments={tournaments} registrations={registrations} books={resultBooks} drawSettings={drawSettings} weights={medalWeights}
          onPublish={(scopeKey, payload) => {
            persistScopedArtifact(scopeKey, "REPORT_PUBLICATION", payload)
            const published = readScheduleData<Record<string, unknown>>(reportsKey)
            published[scopeKey] = payload
            localStorage.setItem(reportsKey, JSON.stringify(published))
          }} />
      case "notifications":
        return <NotificationsView items={alerts} read={readAlerts} onReadAll={() => markAlertsRead(alerts.map((item) => item.id))}
          onOpen={(item) => {
            markAlertsRead([item.id])
            navigate(item.destination, item.tournament)
          }} />
      case "profile":
        return <OfficialProfileView user={user} avatarUrl={avatarUrl} />
      case "settings":
        return <SettingsView email={email} officialName={user.name || user.email} avatarUrl={avatarUrl} onAvatarChange={() => setAvatarVersion(value => value + 1)} />
      default:
        return null
    }
  }

  return (
    <div className="role-theme-official fixed inset-0 flex overflow-hidden bg-gray-50">
      <aside className="hidden w-68 shrink-0 flex-col bg-zinc-900 text-white lg:flex">
        {navigation}
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Workspace header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center px-4 lg:px-7 gap-3 shrink-0">
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger aria-label="Open navigation" className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden">
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" aria-describedby={undefined}
              className="role-theme-official w-72 max-w-[92vw] gap-0 border-0 bg-zinc-900 text-white">
              <SheetTitle className="sr-only">Official navigation</SheetTitle>
              {navigation}
            </SheetContent>
          </Sheet>
          <div className="flex min-w-0 items-center gap-2">
            <MobileBrand role="Official" />
            <div className="hidden min-w-0 min-[480px]:block">
              <span className="block truncate font-semibold text-gray-900 text-sm">
                {activePage}
              </span>
              <p className="hidden sm:block text-xs text-zinc-600">
                Official workspace{activeGroup?.label && " · " + activeGroup.label}
              </p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden max-w-48 truncate text-sm font-medium text-zinc-700 md:block">{user.name}</span>
            <UserGuide audience="official" />
            <button type="button" onClick={() => navigate("notifications")}
              aria-label={unreadAlerts ? `Notifications, ${unreadAlerts} unread` : "Notifications"}
              aria-current={activeView === "notifications" ? "page" : undefined}
              className="relative rounded-lg p-2 text-zinc-700 hover:bg-gray-100">
              <Bell aria-hidden="true" className="size-5" />
              {unreadAlerts > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-4 rounded-full role-primary-bg px-1 text-center text-[10px] font-semibold leading-4 text-white">
                {unreadAlerts > 99 ? "99+" : unreadAlerts}
              </span>}
            </button>
            <RoleSwitcher user={user} avatarUrl={avatarUrl} onProfile={() => navigate("profile")} onLogout={onLogout} onRoleSwitch={onRoleSwitch} />
          </div>
        </header>

        {/* Content */}
        <main ref={content} aria-label={activePage} className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain p-3 sm:p-5 lg:p-7">
          <div className="mx-auto max-w-7xl [overflow-wrap:break-word]">{renderView()}</div>
        </main>
      </div>
    </div>
  )
}
