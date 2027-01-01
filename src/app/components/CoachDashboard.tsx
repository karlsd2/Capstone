import { readAthletePreferences } from "../lib/athleteSettings";
import { CoachPublishedSchedules, CoachTournaments } from "./CoachCompetitionPages";
import { Paginated } from "./Paginated";
import { readTournamentRegistrations } from "../lib/registrations";
import { readCoachApplications } from "../lib/coachApplications";
import { defaultCoachSettings, readCoachSettings, type CoachSettings } from "../lib/coachSettings";
import { coachNotifications, markCoachNotificationsRead, readCoachNotificationIds, type CoachNotification } from "../lib/coachNotifications";
import { CoachNotifications, CoachProfile } from "./CoachAccountViews";
import { CoachRegistrations } from "./CoachRegistrations";
import { CoachBeltPromotions } from "./BeltPromotionViews";
import { CoachRankings, CoachResults, CoachTeamAnalytics, TeamResultList, useTeamResultRows } from "./CoachPerformanceViews";
import { useTournamentCatalog } from "../lib/tournamentCatalog";
import { tournamentDates } from "./TournamentDialog";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { findTeam, mockTeams, newTeam, teamCoach, type Team } from "../lib/teams";
import { requestsForTeam, rosterForTeam, saveRosterRequests, type RosterJoinRequest } from "../lib/rosters";
import { StaffPanel } from "./CoachingStaff";
import {
  LayoutDashboard, Users, UserCheck, Trophy, ClipboardList,
  Calendar, BarChart2, User, Bell, Settings, LogOut,
  Menu, X, Search, MapPin, Clock, ChevronRight,
  CheckCircle, XCircle, Eye,
  Pencil, Save, TrendingUp, Award,
} from "lucide-react";
import { RoleSwitcher } from "./RoleSwitcher";
import { Brand, MobileBrand } from "./Brand";
import { UserGuide } from "./UserGuide";
import { CoachAvatar } from "./CoachAvatar";
import { listNotificationsApi, markNotificationReadApi, type ApiNotification } from "../lib/apiNotifications";
import { EventCalendar, EventCalendarPreview } from "./EventCalendar";
import type { AuthUser, UserRole } from "./LoginPage";
import { readAthleteProfile, reviewAthleteBeltClaim } from "../lib/athleteProfiles";
import { decideAthleteJoinRequestApi, listTeamJoinRequestsApi, toRosterJoinRequest, type ApiAthleteJoinRequest } from "../lib/apiAthlete";
import { readCoachProfile, removeCoachProfileAvatar, saveCoachProfileAvatar } from "../lib/coachProfiles";
import { BeltBadge } from "./BeltBadge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";


// ─── Types ────────────────────────────────────────────────────────────────────

type CoachView =
  | "dashboard"
  | "team"
  | "athletes"
  | "join-requests"
  | "tournaments"
  | "event-calendar"
  | "registrations"
  | "schedules"
  | "results"
  | "promotions"
  | "rankings"
  | "analytics"
  | "coach-profile"
  | "notifications"
  | "settings";

interface CoachDashboardProps {
  teams: Team[];
  onSaveTeam: (team: Team) => void;
  user: AuthUser;
  onLogout: () => void;
  onRoleSwitch?: (role: UserRole) => void;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const TeamContext = createContext<Team>(mockTeams[0]);

function useCoachTeam() {
  const { tournaments } = useTournamentCatalog();
  const team = useContext(TeamContext);
  const teamInfo = {
    ...team,
    description: team.description ?? "",
    location: team.location || "—",
    contact: team.contactEmail ?? team.headCoach.email,
    phone: team.phone ?? "—",
    founded: team.id === 1 ? "2015" : undefined,
  };
  const roster = rosterForTeam(team);
  const registrations = readTournamentRegistrations().filter(entry => entry.team === team.name);
  return {
    teamInfo, roster, registrations,
    tournaments: tournaments.map(tournament => ({
      ...tournament,
      date: tournamentDates(tournament),
      registered: registrations.filter(entry => entry.tournament === (tournament.registrationName ?? tournament.name) && entry.status === "approved").length,
    })),
  };
}

const coachAvatarMaxBytes = 5 * 1024 * 1024;
const coachAvatarTypes = new Set(["image/jpeg", "image/png"]);

function prepareCoachAvatar(file: File) {
  if (!coachAvatarTypes.has(file.type) || !/\.(jpe?g|png)$/i.test(file.name)) {
    throw new Error("Use a JPG, JPEG, or PNG image.");
  }
  if (file.size > coachAvatarMaxBytes) throw new Error("Profile pictures must be 5 MB or smaller.");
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




// ─── Shared UI ────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Active: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    Inactive: "bg-zinc-100 text-zinc-500 border border-zinc-200",
    Suspended: "bg-red-100 text-red-700 border border-red-200",
    Pending: "bg-amber-100 text-amber-700 border border-amber-200",
    Accepted: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    Rejected: "bg-red-100 text-red-700 border border-red-200",
    "Registration Open": "bg-emerald-100 text-emerald-700 border border-emerald-200",
    Upcoming: "bg-blue-100 text-blue-700 border border-blue-200",
    Ongoing: "role-primary-muted role-primary-text border role-primary-border",
    Completed: "bg-zinc-100 text-zinc-500 border border-zinc-200",
    Confirmed: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    Submitted: "bg-blue-100 text-blue-700 border border-blue-200",
    Draft: "bg-zinc-100 text-zinc-500 border border-zinc-200",
    Live: "bg-red-100 text-red-700 border border-red-200",
    Win: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    Loss: "bg-red-100 text-red-600 border border-red-200",
    Verified: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    "Pending coach verification": "bg-amber-100 text-amber-700 border border-amber-200",
    "Needs correction": "bg-red-100 text-red-700 border border-red-200",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${map[status] ?? "bg-zinc-100 text-zinc-500"}`}>
      {status}
    </span>
  );
}

function Modal({ title, message, confirmLabel, confirmClass, onConfirm, onCancel }: {
  title: string; message: string; confirmLabel: string;
  confirmClass: string; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <h3 className="text-lg font-bold text-zinc-900 mb-2">{title}</h3>
        <p className="text-sm text-zinc-500 mb-6 leading-relaxed">{message}</p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-2.5 border border-gray-200 text-zinc-600 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors">Cancel</button>
          <button onClick={onConfirm} className={`flex-1 py-2.5 text-white rounded-xl text-sm font-semibold transition-colors ${confirmClass}`}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

// ─── DASHBOARD VIEW ───────────────────────────────────────────────────────────

function DashboardView({ openCalendar, setView, pendingCount, requests, coachName, avatarUrl }: { openCalendar: (day?: string, tournamentId?: string) => void; requests: RosterJoinRequest[]; setView: (v: CoachView) => void; pendingCount: number; coachName: string; avatarUrl?: string }) {
  const { teamInfo, roster, registrations, tournaments } = useCoachTeam();
  const results = useTeamResultRows(teamInfo.name);
  const activeAthletes = roster.filter((a) => a.status === "Active").length;
  const upcomingTournaments = tournaments.filter((t) => t.status !== "Completed").length;
  const confirmedRegs = registrations.filter((r) => r.status === "approved").length;
  const pendingRequests = requests.filter((request) => request.status === "Pending");
  const metrics = [
    { label: "Athletes", value: roster.length, detail: `${activeAthletes} active`, icon: Users, view: "athletes" },
    { label: "Join requests", value: pendingCount, detail: "Awaiting review", icon: UserCheck, view: "join-requests" },
    { label: "Tournaments", value: upcomingTournaments, detail: "Upcoming or ongoing", icon: Trophy, view: "tournaments" },
    { label: "Registrations", value: confirmedRegs, detail: "Registered entries", icon: ClipboardList, view: "registrations" },
  ] as const;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-emerald-200 bg-linear-to-br from-white to-emerald-50 p-5 sm:p-7">
        <div className="flex min-w-0 items-center gap-4">
          <CoachAvatar name={coachName} src={avatarUrl} size="md" />
          <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-emerald-800">Coach dashboard</p>
            <StatusBadge status="Verified" />
          </div>
          <h1 className="break-words text-2xl font-bold tracking-tight text-slate-950 sm:text-4xl">{teamInfo.name}</h1>
          {teamInfo.location && (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin aria-hidden="true" className="size-4 shrink-0" />{teamInfo.location}
            </p>
          )}
          </div>
        </div>
        <button type="button" onClick={() => setView("team")} className="rounded-xl role-primary-bg role-primary-bg-hover px-4 py-2.5 text-sm font-semibold text-white transition-colors">
          Manage team
        </button>
      </header>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ label, value, detail, icon: Icon, view }) => (
          <button key={view} type="button" onClick={() => setView(view)}
            className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-700">
            <span className="mb-3 flex items-center justify-between gap-2">
              <span className="grid size-9 place-items-center rounded-lg role-primary-soft role-primary-text"><Icon aria-hidden="true" className="size-4" /></span>
              <ChevronRight aria-hidden="true" className="size-4 text-slate-500" />
            </span>
            <span className="block text-2xl font-bold tabular-nums text-slate-950">{value}</span>
            <span className="block text-sm font-semibold text-slate-800">{label}</span>
            <span className="mt-1 block text-xs text-slate-600">{detail}</span>
          </button>
        ))}
      </div>

      {/* Two-col lower */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Join Requests */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-zinc-800">Join Requests</h3>
              {pendingCount > 0 && (
                <span className="w-5 h-5 role-primary-bg text-white text-xs font-bold rounded-full flex items-center justify-center">{pendingCount}</span>
              )}
            </div>
            <button onClick={() => setView("join-requests")} className="text-xs role-primary-text font-medium flex items-center gap-1">View All <ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
          {pendingRequests.length === 0 ? (
            <div className="px-5 py-10 text-center text-zinc-400 text-sm">No pending requests</div>
          ) : (
            <div className="divide-y divide-gray-50">
              {pendingRequests.map((req) => (
                <div key={req.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="w-9 h-9 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-700 text-xs font-bold shrink-0">
                    {req.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-zinc-900 text-sm">{req.name}</p>
                    <p className="text-zinc-400 text-xs">{req.category} · {req.requestDate}</p>
                  </div>
                  <StatusBadge status="Pending" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Tournaments */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="font-semibold text-zinc-800">Upcoming Tournaments</h3>
            <button onClick={() => setView("tournaments")} className="text-xs role-primary-text font-medium flex items-center gap-1">View All <ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
          <div className="divide-y divide-gray-50">
            {tournaments.filter((t) => t.status !== "Completed").map((t) => (
              <div key={t.id} className="flex items-start gap-3 px-5 py-3.5">
                <div className="w-9 h-9 bg-zinc-100 rounded-xl flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-zinc-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-zinc-900 text-sm leading-snug">{t.name}</p>
                  <p className="text-zinc-400 text-xs mt-0.5">{t.date} · {t.registered} team entries</p>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <EventCalendarPreview onDay={day => openCalendar(day)} onEvent={id => openCalendar(undefined, id)} onOpen={() => setView("event-calendar")} />

      {/* Recent Results */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-zinc-800">Recent Results</h3>
          <button onClick={() => setView("results")} className="text-xs role-primary-text font-medium flex items-center gap-1">View All <ChevronRight className="w-3.5 h-3.5" /></button>
        </div>
        <div className="p-3"><TeamResultList rows={results.slice(0, 3)} /></div>
      </div>
    </div>
  );
}

// ─── MY TEAM VIEW ─────────────────────────────────────────────────────────────

function TeamView({ onViewRoster, onSave, onCreateTeam, coachName, avatarUrl }: { onViewRoster: () => void; onSave?: (team: Team) => void; onCreateTeam?: () => void; coachName: string; avatarUrl?: string }) {
  const team = useContext(TeamContext);
  const { teamInfo, roster, registrations } = useCoachTeam();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const fields = [
    { name: "location", label: "Location", type: "text", value: team.location },
    { name: "contactEmail", label: "Contact email", type: "email", value: teamInfo.contact },
    { name: "phone", label: "Phone", type: "tel", value: team.phone ?? "" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-linear-to-br from-white to-emerald-50 p-5 sm:p-7">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">My Team</h1>
          <p className="mt-1 text-sm text-slate-600">{onSave
            ? "Manage your team profile and contact details."
            : "View your team profile and contact details. Your Head Coach can edit them."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onCreateTeam && <button type="button" onClick={onCreateTeam}
            className="rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
            Create another team
          </button>}
          {onSave && <button
            onClick={() => { setSaved(false); setEditing(!editing); }}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${editing ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50" : "role-primary-bg role-primary-bg-hover text-white"}`}
          >
            {editing ? <><X className="w-4 h-4" />Cancel</> : <><Pencil className="w-4 h-4" />Edit Profile</>}
          </button>}
        </div>
      </div>
      {saved && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Team profile saved.</p>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Team card */}
        <form className="min-w-0 self-start space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!editing || !onSave) return;
            const data = new FormData(event.currentTarget);
            onSave({
              ...team,
              description: String(data.get("description") ?? "").trim(),
              location: String(data.get("location") ?? "").trim(),
              contactEmail: String(data.get("contactEmail") ?? "").trim(),
              phone: String(data.get("phone") ?? "").trim(),
            });
            setEditing(false);
            setSaved(true);
          }}>
          {/* Logo + header */}
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl role-primary-soft role-primary-text text-xl font-bold">
              {teamInfo.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
            </div>
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <h2 className="text-xl font-bold text-zinc-900">{team.name}</h2>
              <div className="flex items-center gap-2 mt-1">
                <StatusBadge status="Verified" />
                {teamInfo.founded && <span className="text-zinc-400 text-xs">Founded {teamInfo.founded}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3">
            <CoachAvatar name={coachName} src={avatarUrl} size="sm" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">Current coach profile</p>
              <p className="truncate text-sm font-semibold text-slate-900">{coachName}</p>
            </div>
          </div>

          <div>
            <label htmlFor="coach-team-description" className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">Description</label>
            {editing ? (
              <textarea id="coach-team-description" name="description" defaultValue={teamInfo.description} maxLength={1000} rows={3}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-zinc-700 focus:outline-none role-focus-border resize-none" />
            ) : (
              <p className="text-sm text-zinc-600 leading-relaxed">{teamInfo.description || "No team description yet."}</p>
            )}
          </div>

          <div className="grid gap-4 rounded-xl bg-slate-50 p-4 [overflow-wrap:anywhere] sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.label}>
                <label htmlFor={`coach-team-${f.name}`} className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1">{f.label}</label>
                {editing ? (
                  <input id={`coach-team-${f.name}`} name={f.name} type={f.type} defaultValue={f.value} maxLength={254} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none role-focus-border" />
                ) : (
                  <p className="text-sm text-zinc-800">{f.value || "Not provided"}</p>
                )}
              </div>
            ))}
          </div>

          {editing && (
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 role-primary-bg role-primary-bg-hover text-white rounded-xl text-sm font-semibold transition-colors"
            >
              <Save className="w-4 h-4" />Save Changes
            </button>
          )}
        </form>

        {/* Stats sidebar */}
        <div className="space-y-4">
          <StaffPanel team={teamInfo} />
          <button onClick={onViewRoster} className="w-full rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm font-semibold text-green-800 hover:bg-green-100">
            View athlete roster ({roster.length})
          </button>
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h3 className="font-semibold text-zinc-800 mb-4">Team Statistics</h3>
            <div className="space-y-3">
              {[
                { label: "Total Athletes", value: roster.length },
                { label: "Active Athletes", value: roster.filter((a) => a.status === "Active").length },
                { label: "Tournaments Participated", value: teamInfo.tournaments },
                { label: "Gold Medals", value: teamInfo.gold },
                { label: "Total Registrations", value: registrations.length },
              ].map((s) => (
                <div key={s.label} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0">
                  <span className="text-sm text-zinc-500">{s.label}</span>
                  <span className="font-bold text-zinc-900">{s.value}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

// ─── ATHLETES VIEW ────────────────────────────────────────────────────────────

function AthletesView({ coach, onReviewRequests }: { coach: string; onReviewRequests: () => void }) {
  const { teamInfo, roster } = useCoachTeam();
  const results = useTeamResultRows(teamInfo.name);
  const [search, setSearch] = useState("");
  const [selectedAthlete, setSelectedAthlete] = useState<typeof roster[number] | null>(null);
  const [, refreshBeltClaim] = useState(0);

  const filtered = roster.filter(
    (a) => a.name.toLowerCase().includes(search.toLowerCase()) || a.athleteId.toLowerCase().includes(search.toLowerCase())
  );

  if (selectedAthlete) {
    const beltClaim = selectedAthlete.email ? readAthleteProfile(selectedAthlete.email)?.beltClaim : undefined;
    const reviewClaim = (approved: boolean) => {
      if (!selectedAthlete.email) return;
      try {
        reviewAthleteBeltClaim(selectedAthlete.email, coach, approved,
          approved ? "Rank verified from submitted credential." : "Please submit a clearer belt credential.");
        refreshBeltClaim(value => value + 1);
      } catch {
        // The claim can be absent if the athlete updates their profile in another tab.
      }
    };
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <button aria-label="Back to athlete roster" onClick={() => setSelectedAthlete(null)} className="rounded-lg border border-emerald-200 bg-white p-2 transition-colors hover:bg-emerald-100">
            <ChevronRight className="w-5 h-5 text-zinc-500 rotate-180" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">{selectedAthlete.name}</h1>
            <p className="text-zinc-500 text-sm">{selectedAthlete.athleteId}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            {/* Profile card */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              <div className="flex items-center gap-5 mb-6">
                <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl role-primary-soft role-primary-text text-xl font-bold">
                  {selectedAthlete.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-zinc-900">{selectedAthlete.name}</h2>
                  <p className="text-zinc-500 text-sm">{selectedAthlete.gender} · {selectedAthlete.ageCategory}</p>
                  <StatusBadge status={selectedAthlete.status} />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  { label: "Athlete ID", value: selectedAthlete.athleteId },
                  { label: "Gender", value: selectedAthlete.gender },
                  { label: "Age Category", value: selectedAthlete.ageCategory },
                  { label: "Division", value: selectedAthlete.division },
                  { label: "Weight Category", value: selectedAthlete.weight },
                  { label: "Belt Rank", value: selectedAthlete.belt },
                ].map((f) => (
                  <div key={f.label}>
                    <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-0.5">{f.label}</p>
                    <p className="text-sm font-medium text-zinc-800">{f.label === "Belt Rank" ? <BeltBadge belt={f.value} /> : f.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {beltClaim && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-zinc-900">Declared belt rank</h3>
                  <p className="mt-1 text-sm text-zinc-700">{beltClaim.rank} · Awarded {beltClaim.awardedOn}</p>
                  {beltClaim.credentialName && <p className="mt-1 text-xs text-zinc-600">Credential submitted: {beltClaim.credentialName}</p>}
                  {beltClaim.reviewNotes && <p className="mt-2 text-sm text-zinc-700">{beltClaim.reviewNotes}</p>}
                </div>
                <StatusBadge status={beltClaim.status} />
              </div>
              {beltClaim.status === "Pending coach verification" && <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => reviewClaim(true)} className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">Verify belt rank</button>
                <button type="button" onClick={() => reviewClaim(false)} className="rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100">Request correction</button>
              </div>}
            </div>}

            {/* Tournament history */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-semibold text-zinc-800">Tournament History</h3>
              </div>
              <div className="p-3"><TeamResultList rows={results.filter(row =>
                row.athleteId ? row.athleteId === selectedAthlete.athleteId : row.athlete === selectedAthlete.name
              )} /></div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-200 p-5">
              <h3 className="font-semibold text-zinc-800 mb-3">Team Affiliation</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Team</span>
                  <span className="font-medium text-zinc-800">{teamInfo.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Status</span>
                  <StatusBadge status="Accepted" />
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Tournaments</span>
                  <span className="font-medium text-zinc-800">{selectedAthlete.tournaments}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-linear-to-br from-white to-emerald-50 p-5 sm:p-7">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Athlete Roster</h1>
          <p className="mt-1 text-sm text-slate-600">{teamInfo.name} · {roster.length} {roster.length === 1 ? "athlete" : "athletes"}</p>
        </div>
        <button type="button" onClick={onReviewRequests} className="flex items-center gap-2 rounded-xl role-primary-bg role-primary-bg-hover px-4 py-2.5 text-sm font-semibold text-white transition-colors">
          <UserCheck aria-hidden="true" className="size-4" />Review join requests
        </button>
      </div>

      <p className="text-sm text-slate-600">Athletes join this roster when you accept their membership request.</p>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="relative w-full max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input type="search" aria-label="Search athletes by name or ID" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search athletes…"
          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none role-focus-border" />
          </div>
          <p className="text-sm text-slate-600">{filtered.length} of {roster.length} athletes</p>
        </div>
        <Paginated count={filtered.length} filters={[search]}>{(start, end) => (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Athlete</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">ID</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden sm:table-cell">Gender</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">Category</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">Division</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Weight</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr></thead>
              <tbody>
                {!filtered.length && (
                  <tr><td colSpan={8} className="px-5 py-8 text-center text-zinc-500">
                    {roster.length ? "No athletes match your search." : "No athletes on this team yet."}
                  </td></tr>
                )}
                {filtered.slice(start, end).map((a) => (
                  <tr key={a.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg role-primary-soft role-primary-text text-xs font-bold">
                          {a.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                        </div>
                        <div>
                          <p className="font-medium text-zinc-900">{a.name}</p>
                          <p className="text-zinc-400 text-xs"><BeltBadge belt={a.belt} /></p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-zinc-500 hidden md:table-cell">{a.athleteId}</td>
                    <td className="px-5 py-4 text-zinc-600 hidden sm:table-cell">{a.gender}</td>
                    <td className="px-5 py-4 text-zinc-600 hidden lg:table-cell">{a.ageCategory}</td>
                    <td className="px-5 py-4 text-zinc-600 hidden lg:table-cell">{a.division}</td>
                    <td className="px-5 py-4 text-zinc-600 hidden md:table-cell">{a.weight}</td>
                    <td className="px-5 py-4"><StatusBadge status={a.status} /></td>
                    <td className="px-5 py-4">
                      <button onClick={() => setSelectedAthlete(a)}
                        className="flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold role-primary-text hover:bg-emerald-50">
                        <Eye className="w-3.5 h-3.5" />View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}</Paginated>
      </div>
      <StaffPanel team={teamInfo} />
    </div>
  );
}

// ─── JOIN REQUESTS VIEW ───────────────────────────────────────────────────────

function JoinRequestsView({ requests, onSave }: { requests: RosterJoinRequest[]; onSave?: (id: number, status: "Accepted" | "Rejected") => void | Promise<void> }) {
  const [modal, setModal] = useState<{ type: "accept" | "reject"; id: number } | null>(null);
  const [filterStatus, setFilterStatus] = useState("Pending");
  const [saveError, setSaveError] = useState(false);

  const handleConfirm = async () => {
    if (!modal || !onSave) return;
    try {
      await onSave(modal.id, modal.type === "accept" ? "Accepted" : "Rejected");
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
    setModal(null);
  };

  const filtered = requests.filter((r) => filterStatus === "All" || r.status === filterStatus);
  const pending = requests.filter((r) => r.status === "Pending").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-linear-to-br from-white to-emerald-50 p-5 sm:p-7">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Join Requests</h1>
          <p className="mt-1 text-sm text-slate-600">{onSave
            ? "Review athletes who want to join your team."
            : "Track requests for your team. Your Head Coach accepts or rejects them."}</p>
        </div>
        <span className="rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-sm font-semibold text-emerald-800">{pending} awaiting review</span>
      </header>
      {saveError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">Could not save the decision. Check that browser storage is available and try again.</p>}

      {/* Filter tabs */}
      <div role="group" aria-label="Filter requests by status" className="flex w-fit flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {["All", "Pending", "Accepted", "Rejected", "Withdrawn"].map((s) => (
          <button key={s} onClick={() => setFilterStatus(s)} aria-pressed={filterStatus === s}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${filterStatus === s ? "bg-emerald-50 text-emerald-800" : "text-slate-600 hover:bg-slate-100"}`}>
            {s} <span className="ml-1 tabular-nums">{s === "All" ? requests.length : requests.filter(request => request.status === s).length}</span>
          </button>
        ))}
      </div>

      <Paginated count={filtered.length} filters={[filterStatus]}>{(start, end) => (
        <div className="space-y-4">
          {filtered.slice(start, end).map((req) => (
            <div key={req.id} className={`rounded-2xl border border-l-4 bg-white p-5 shadow-sm ${req.status === "Pending" ? "border-amber-200 border-l-amber-400" : "border-slate-200"}`}>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl role-primary-soft role-primary-text font-bold">
                    {req.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                  </div>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-zinc-900">{req.name}</h3>
                      <StatusBadge status={req.status} />
                    </div>
                    {req.age !== null && <p className="mt-0.5 text-sm text-slate-600">{req.gender} · Age {req.age} · {req.category}</p>}
                    <p className="text-zinc-400 text-xs mt-0.5">ID: {req.athleteId} · Requested {req.requestDate}</p>
                  </div>
                </div>
                {onSave && req.status === "Pending" && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 pt-3 sm:border-0 sm:pt-0">
                      <button
                        onClick={() => setModal({ type: "accept", id: req.id })}
                        className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />Accept
                      </button>
                      <button
                        onClick={() => setModal({ type: "reject", id: req.id })}
                        className="flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />Reject
                      </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center text-zinc-400">
              <UserCheck className="w-8 h-8 mx-auto mb-2 opacity-30" />
              No {filterStatus !== "All" ? filterStatus.toLowerCase() : ""} requests
            </div>
          )}
        </div>
      )}</Paginated>

      {/* Modals */}
      {modal?.type === "accept" && (
        <Modal
          title="Accept Athlete?"
          message="Accepting this request will confirm the athlete's affiliation with your team. They will appear on your team roster."
          confirmLabel="Confirm"
          confirmClass="bg-emerald-600 hover:bg-emerald-700"
          onConfirm={handleConfirm}
          onCancel={() => setModal(null)}
        />
      )}
      {modal?.type === "reject" && (
        <Modal
          title="Reject Join Request?"
          message="The request will be marked as rejected in the athlete’s request history. Your roster will stay the same."
          confirmLabel="Reject Request"
          confirmClass="bg-red-700 hover:bg-red-800"
          onConfirm={handleConfirm}
          onCancel={() => setModal(null)}
        />
      )}
    </div>
  );
}

// ─── TOURNAMENTS VIEW ─────────────────────────────────────────────────────────


function LegacySettingsView() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Settings</h1>
        <p className="text-zinc-500 text-sm mt-0.5">Manage your account preferences</p>
      </div>

      {[
        {
          title: "Notification Preferences",
          items: ["Email alerts for new join requests", "Email alerts for schedule updates", "Email alerts for registration confirmations", "Tournament announcements"],
        },
        {
          title: "Privacy",
          items: ["Show team profile publicly", "Show athlete roster publicly", "Allow athletes to find your team"],
        },
      ].map((section) => (
        <div key={section.title} className="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 className="font-semibold text-zinc-800 mb-4">{section.title}</h3>
          <div className="space-y-3">
            {section.items.map((item) => (
              <label key={item} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0 cursor-pointer">
                <span className="text-sm text-zinc-700">{item}</span>
                <div className="relative w-10 h-5 bg-zinc-200 rounded-full role-peer-checked-bg transition-colors">
                  <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow" />
                </div>
              </label>
            ))}
          </div>
        </div>
      ))}

      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h3 className="font-semibold text-zinc-800 mb-4">Account</h3>
        <div className="space-y-3">
          <button className="w-full py-2.5 border border-gray-200 text-zinc-600 hover:bg-gray-50 rounded-xl text-sm font-medium transition-colors text-left px-4">Change Password</button>
          <button className="w-full py-2.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-xl text-sm font-medium transition-colors text-left px-4">Deactivate Account</button>
        </div>
      </div>
    </div>
  );
}

// ─── SIDEBAR ─────────────────────────────────────────────────────────────────


function CoachSettingsView({ email, teamName, designation, coachName, avatarUrl, onAvatarChange }: { email: string; teamName?: string; designation?: string; coachName: string; avatarUrl?: string; onAvatarChange: () => void }) {
  const [settings, setSettings] = useState<CoachSettings>(() => readCoachSettings(email));
  const [notice, setNotice] = useState("");
  const [savedAvatar, setSavedAvatar] = useState(avatarUrl);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const isHeadCoach = designation === "Head Coach";
  function update<K extends keyof CoachSettings>(key: K, value: CoachSettings[K]) {
    setSettings(current => ({ ...current, [key]: value }));
    setNotice("");
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      localStorage.setItem(`tkd-region-v-coach-settings:${email}`, JSON.stringify(settings));
      onAvatarChange();
      setNotice("Coach settings saved for this browser preview.");
    } catch {
      setNotice("Could not save settings. Check browser storage and try again.");
    }
  }
  function reset() {
    setSettings(defaultCoachSettings);
    setNotice("Default coach settings restored. Select Save changes to keep them.");
  }
  async function uploadAvatar(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarBusy(true);
    setAvatarMessage("");
    setAvatarError("");
    try {
      const dataUrl = await prepareCoachAvatar(file);
      const updated = saveCoachProfileAvatar(email, dataUrl);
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
      const updated = removeCoachProfileAvatar(email);
      setSavedAvatar(updated.avatarDataUrl);
      onAvatarChange();
      setAvatarMessage("Profile picture removed. Your default avatar is now shown.");
    } catch (failure) {
      setAvatarError(failure instanceof Error ? failure.message : "Profile picture could not be removed.");
    } finally {
      setAvatarBusy(false);
    }
  }
  const notificationItems = [
    ["joinRequests", "New athlete join requests", "Know when an athlete asks to join your team."],
    ["scheduleUpdates", "Schedule updates", "See changes to tournament schedules and areas."],
    ["registrationUpdates", "Registration confirmations", "Track registrations and removals."],
    ["announcements", "Tournament announcements", "Receive published updates from tournament officials."],
  ] as const;
  const visibilityItems = [
    ["showTeamProfile", "Show team profile publicly", "Allow guests to view your team information."],
    ["showRoster", "Show athlete roster publicly", "Display approved team athletes on the public team page."],
    ["discoverable", "Allow athletes to find your team", "Include the team in athlete join-request search."],
  ] as const;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-white to-emerald-50 p-5 sm:p-7"><h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Settings</h1><p className="mt-1 text-sm text-slate-600">Manage your coach preferences{teamName ? ` for ${teamName}.` : "."}</p></header>
      <form onSubmit={save} className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            <CoachAvatar name={coachName} src={savedAvatar} size="md" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-slate-950">Profile picture</h2>
              <p className="mt-1 text-sm text-slate-600">Use a clear photo for your coach profile, dashboard and team view.</p>
              <p className="mt-1 text-xs text-slate-500">JPG, JPEG or PNG · maximum 5 MB</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className={`inline-flex cursor-pointer items-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 ${avatarBusy ? "pointer-events-none opacity-60" : ""}`}>
              {avatarBusy ? "Saving picture…" : savedAvatar ? "Change picture" : "Upload picture"}
              <input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" className="sr-only" disabled={avatarBusy} onChange={uploadAvatar} />
            </label>
            {savedAvatar && <button type="button" disabled={avatarBusy} onClick={removeAvatar} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Remove picture</button>}
          </div>
          {avatarMessage && <p role="status" className="mt-3 text-sm text-emerald-700">{avatarMessage}</p>}
          {avatarError && <p role="alert" className="mt-3 text-sm text-red-700">{avatarError}</p>}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="font-semibold text-slate-950">Notification preferences</h2><p className="mt-1 text-sm text-slate-600">Choose which updates appear in your coach workspace.</p>
          <div className="mt-4 divide-y divide-slate-100">{notificationItems.map(([key, label, detail]) => <label key={key} className="flex cursor-pointer items-start gap-3 py-3 first:pt-0 last:pb-0"><input type="checkbox" checked={settings[key]} onChange={event => update(key, event.target.checked)} className="mt-1 size-4 accent-emerald-700" /><span><span className="block text-sm font-medium text-slate-800">{label}</span><span className="block text-xs text-slate-500">{detail}</span></span></label>)}</div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold text-slate-950">Team visibility</h2><p className="mt-1 text-sm text-slate-600">Control how athletes and guests discover your team.</p></div>{!isHeadCoach && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Head Coach managed</span>}</div>
          <div className="mt-4 divide-y divide-slate-100">{visibilityItems.map(([key, label, detail]) => <label key={key} className={`flex items-start gap-3 py-3 first:pt-0 last:pb-0 ${isHeadCoach ? "cursor-pointer" : "opacity-60"}`}><input type="checkbox" checked={settings[key]} disabled={!isHeadCoach} onChange={event => update(key, event.target.checked)} className="mt-1 size-4 accent-emerald-700" /><span><span className="block text-sm font-medium text-slate-800">{label}</span><span className="block text-xs text-slate-500">{detail}</span></span></label>)}</div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="font-semibold text-slate-950">Workspace</h2><p className="mt-1 text-sm text-slate-600">Choose the page shown first after entering the Coach workspace.</p><label className="mt-4 block max-w-sm text-sm font-medium text-slate-700">Default landing page<select value={settings.defaultView} onChange={event => update("defaultView", event.target.value as CoachSettings["defaultView"])} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="dashboard">Coach Dashboard</option><option value="notifications">Notifications</option></select></label></section>
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={reset} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Restore defaults</button><button type="submit" className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">Save changes</button></div>
      </form>
    </div>
  );
}

const navGroups = [
  {
    items: [
      { id: "dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Team Management",
    items: [
      { id: "team" as const, label: "My Team", icon: Users },
      { id: "athletes" as const, label: "Athletes", icon: User },
      { id: "join-requests" as const, label: "Join Requests", icon: UserCheck },
      { id: "promotions" as const, label: "Belt Promotions", icon: Award },
    ],
  },
  {
    label: "Competitions",
    items: [
      { id: "event-calendar" as const, label: "Event Calendar", icon: Calendar },
      { id: "tournaments" as const, label: "Tournaments", icon: Trophy },
      { id: "registrations" as const, label: "Registrations", icon: ClipboardList },
      { id: "schedules" as const, label: "Schedules", icon: Calendar },
    ],
  },
  {
    label: "Analysis",
    items: [
      { id: "results" as const, label: "Results", icon: BarChart2 },
      { id: "rankings" as const, label: "Rankings", icon: Trophy },
      { id: "analytics" as const, label: "Team Analytics", icon: TrendingUp },
    ],
  },
  {
    label: "Account",
    items: [
      { id: "coach-profile" as const, label: "Coach Profile", icon: User },
      { id: "notifications" as const, label: "Notifications", icon: Bell },
      { id: "settings" as const, label: "Settings", icon: Settings },
    ],
  },
];

function Sidebar({
  view, setView, pendingCount, unreadCount, mobile, onClose,
}: {
  view: CoachView;
  setView: (v: CoachView) => void;
  pendingCount: number;
  unreadCount: number;
  mobile?: boolean;
  onClose?: () => void;
}) {
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(["Team Management", "Competitions", "Analysis", "Account"]),
  );
  const badges: Partial<Record<CoachView, number>> = {
    "join-requests": pendingCount,
    notifications: unreadCount,
  };
  const toggleGroup = (label: string) => {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  return (
    <div className={`flex flex-col ${mobile ? "w-72" : "w-64"} h-full bg-zinc-950 border-r border-zinc-800`}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-zinc-800">
        <Brand inverse subtitle="Verified Coach" />
        {mobile && onClose && (
          <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
        {navGroups.map((group, gi) => (
          <div key={gi}>
            {group.label && (
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                aria-expanded={!collapsedGroups.has(group.label)}
                className="mb-1.5 flex w-full items-center justify-between rounded-md px-3 py-1 text-left text-xs font-semibold uppercase tracking-widest text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-zinc-300"
              >
                <span>{group.label}</span>
                <ChevronRight className={`size-3.5 transition-transform ${collapsedGroups.has(group.label) ? "" : "rotate-90"}`} />
              </button>
            )}
            <div className={`space-y-0.5 ${collapsedGroups.has(group.label ?? "") ? "hidden" : ""}`}>
              {group.items.map(({ id, label, icon: Icon }) => {
                const badge = badges[id];
                const isActive = view === id;
                return (
                  <button
                    key={id}
                    onClick={() => { setView(id); onClose?.(); }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${isActive ? "role-sidebar-active" : "text-zinc-400 hover:text-white hover:bg-zinc-800/60"}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {label}
                    </span>
                    {badge != null && badge > 0 && (
                      <span className="w-5 h-5 role-primary-bg text-white text-xs font-bold rounded-full flex items-center justify-center">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────

function CreateTeamDialog({ teams, coach, onCreate, onClose }: {
  teams: Team[]
  coach: { name: string; email: string }
  onCreate: (team: Team) => void
  onClose: () => void
}) {
  const [name, setName] = useState("")
  const [location, setLocation] = useState("")
  const [error, setError] = useState("")
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const normalized = name.trim().replace(/\s+/g, " ")
    if (!normalized) return setError("Enter a team or club name.")
    if (findTeam(teams, normalized)) return setError("A team with this name already exists.")
    onCreate({ ...newTeam(teams, normalized, coach, location.trim()), createdAt: new Date() })
  }
  return <Dialog open onOpenChange={open => { if (!open) onClose() }}>
    <DialogContent className="max-w-lg rounded-2xl bg-white text-zinc-900">
      <DialogTitle>Create another team</DialogTitle>
      <DialogDescription>As a verified Head Coach, you can create and manage another team. You will be assigned as its Head Coach.</DialogDescription>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <label className="block text-sm font-semibold">Team or club name
          <input value={name} onChange={event => { setName(event.target.value); setError("") }} required maxLength={100}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-600" />
        </label>
        <label className="block text-sm font-semibold">Location
          <input value={location} onChange={event => setLocation(event.target.value)} maxLength={120}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3 py-2.5 font-normal outline-none focus:border-emerald-600" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-zinc-100 pt-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold">Cancel</button>
          <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">Create team</button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}

export function CoachDashboard({ teams, onSaveTeam, user, onLogout, onRoleSwitch }: CoachDashboardProps) {
  const [teamId, setTeamId] = useState<number>();
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const email = user.email.trim().toLowerCase();
  const avatarUrl = readCoachProfile(email)?.avatarDataUrl;
  const { tournaments } = useTournamentCatalog();
  const application = readCoachApplications().find(item => item.email.trim().toLowerCase() === email);
  const affiliations = application && application.status !== "Approved" ? [] :
    teams.filter(team => teamCoach(team, email));
  const activeTeam = affiliations.find(team => team.id === teamId) ?? affiliations[0] ?? teams.find(team => team.id === 1) ?? mockTeams[0];
  const assignedTeam = affiliations.find(team => team.id === activeTeam.id);
  const designation = assignedTeam && teamCoach(assignedTeam, email)?.designation;
  const isHeadCoach = designation === "Head Coach";
  const [{ view, tournamentId, day }, setPage] = useState<{ view: CoachView; day?: string; tournamentId?: string }>(() => ({ view: readCoachSettings(email).defaultView }));
  const content = useRef<HTMLElement>(null);
  useEffect(() => { content.current?.scrollTo(0, 0); }, [view, tournamentId]);
  const setView = (next: CoachView) => setPage({ view: next });
  const openTournament = (next: "tournaments" | "event-calendar" | "registrations" | "schedules", id: string) =>
    setPage({ view: next, tournamentId: id });
  const [mobileOpen, setMobileOpen] = useState(false);

  const [, refreshRequests] = useState(0);
  const [apiRequestRefresh, setApiRequestRefresh] = useState(0);
  const [remoteJoinRequests, setRemoteJoinRequests] = useState<ApiAthleteJoinRequest[]>([]);
  const apiHeadCoach = Boolean(user.apiRoles?.includes("HEAD_COACH"));
  const apiCoach = Boolean(user.apiRoles?.some(role => role === "HEAD_COACH" || role === "ASSISTANT_COACH"));
  const [remoteNotifications, setRemoteNotifications] = useState<ApiNotification[]>([]);
  useEffect(() => {
    const refresh = () => refreshRequests(value => value + 1);
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  useEffect(() => {
    if (!apiHeadCoach || designation !== "Head Coach" || !activeTeam?.id) {
      setRemoteJoinRequests([]);
      return;
    }
    let mounted = true;
    listTeamJoinRequestsApi(activeTeam.id).then(next => {
      if (!mounted) return;
      setRemoteJoinRequests(next);
      // Keep the existing roster presentation in sync with approved API memberships.
      const accepted = next.filter(request => request.status === "Approved").map((request, index) => toRosterJoinRequest(request, index));
      if (accepted.length) {
        const current = requestsForTeam(activeTeam.id);
        const merged = [...current];
        for (const request of accepted) {
          const existing = merged.findIndex(item => item.athleteEmail?.toLowerCase() === request.athleteEmail?.toLowerCase());
          if (existing >= 0) merged[existing] = { ...merged[existing], ...request, status: "Accepted" };
          else merged.push({ ...request, status: "Accepted" });
        }
        saveRosterRequests(activeTeam.id, merged);
      }
    }).catch(() => {
      if (mounted) setRemoteJoinRequests([]);
    });
    return () => { mounted = false; };
  }, [apiHeadCoach, designation, activeTeam?.id, apiRequestRefresh]);
  useEffect(() => {
    if (!apiCoach) {
      setRemoteNotifications([]);
      return;
    }
    let mounted = true;
    listNotificationsApi().then(items => { if (mounted) setRemoteNotifications(items); }).catch(() => { if (mounted) setRemoteNotifications([]); });
    return () => { mounted = false; };
  }, [apiCoach, email, apiRequestRefresh]);
  const localRequests = designation ? requestsForTeam(activeTeam.id).map(request =>
    request.athleteEmail && !readAthletePreferences(request.athleteEmail).discoverable
      ? { ...request, age: null, category: "", gender: "" } : request
  ) : [];
  const apiRequests = remoteJoinRequests.map((request, index) => toRosterJoinRequest(request, index));
  const requestMap = new Map<string, RosterJoinRequest>();
  for (const request of [...apiRequests, ...localRequests]) {
    const key = request.apiId ? `api:${request.apiId}` : `${request.athleteEmail ?? request.athleteId}`;
    if (!requestMap.has(key)) requestMap.set(key, request);
  }
  const requests = [...requestMap.values()];
  const pendingCount = requests.filter((r) => r.status === "Pending").length;
  const preferences = readCoachSettings(email);
  const localNotifications = coachNotifications(application, assignedTeam, tournaments).filter(item => {
    switch (item.view) {
      case "join-requests": return preferences.joinRequests;
      case "schedules": return preferences.scheduleUpdates;
      case "registrations": return preferences.registrationUpdates;
      case "results":
      case "rankings": return preferences.announcements;
      default: return true;
    }
  });
  const remoteMapped: CoachNotification[] = remoteNotifications.map(item => ({
    id: `api:${item.id}`,
    title: item.title,
    detail: item.message,
    date: item.createdAt,
    view: item.link?.includes("promotion") ? "promotions" : item.link?.includes("schedule") ? "schedules" : item.link?.includes("registration") ? "registrations" : item.link?.includes("result") ? "results" : item.link?.includes("ranking") ? "rankings" : item.link?.includes("join") ? "join-requests" : "coach-profile",
  }));
  const notifications = [...remoteMapped, ...localNotifications];
  const readIds = new Set([...readCoachNotificationIds(email), ...remoteNotifications.filter(item => item.read).map(item => `api:${item.id}`)]);
  const unreadCount = notifications.filter(item => !readIds.has(item.id)).length;

  function markRead(ids: string[]) {
    try {
      markCoachNotificationsRead(email, ids);
      ids.filter(id => id.startsWith("api:")).forEach(id => { void markNotificationReadApi(id.slice(4)); });
      refreshRequests(value => value + 1);
      return true;
    } catch {
      return false;
    }
  }

  function openNotification(item: CoachNotification) {
    if (item.tournamentId && (item.view === "registrations" || item.view === "schedules")) {
      openTournament(item.view, item.tournamentId);
    } else {
      setView(item.view);
    }
  }

  const renderView = () => {
    switch (view) {
      case "dashboard": return designation ? <DashboardView openCalendar={(day, tournamentId) => setPage({ view: "event-calendar", day, tournamentId })} requests={requests} setView={setView} pendingCount={pendingCount} coachName={user.name || user.email} avatarUrl={avatarUrl} />
        : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Your coach account has no assigned team. You can still browse tournaments and published schedules.</p>;
      case "team": return designation ? <TeamView onViewRoster={() => setView("athletes")} onSave={isHeadCoach ? onSaveTeam : undefined}
        onCreateTeam={isHeadCoach ? () => setCreateTeamOpen(true) : undefined}
        coachName={user.name || user.email} avatarUrl={avatarUrl} />
        : <p>No team is assigned to your account.</p>;
      case "athletes": return designation ? <AthletesView coach={user.name || user.email} onReviewRequests={() => setView("join-requests")} /> : <p>No team roster is assigned to your account.</p>;
      case "join-requests": return designation ? <JoinRequestsView key={activeTeam.id} requests={requests} onSave={isHeadCoach ? async (id, status) => {
        const apiRequest = requests.find(request => request.id === id)?.apiId;
        if (apiHeadCoach && apiRequest) {
          await decideAthleteJoinRequestApi(apiRequest, status === "Accepted" ? "APPROVED" : "REJECTED");
          setApiRequestRefresh(value => value + 1);
          refreshRequests(value => value + 1);
          return;
        }
        const latest = requestsForTeam(activeTeam.id);
        if (!latest.some(request => request.id === id && request.status === "Pending")) {
          refreshRequests(value => value + 1);
          throw new Error("This request is no longer pending.");
        }
        saveRosterRequests(activeTeam.id, latest.map(request => request.id === id ? { ...request, status } : request));
        refreshRequests(value => value + 1);
      } : undefined} /> : <p>No team is assigned to your account.</p>;
      case "tournaments": return <CoachTournaments key={tournamentId ?? "all"} initialId={tournamentId}
        team={designation ? activeTeam.name : undefined} onCalendar={id => openTournament("event-calendar", id)}
        onRegister={id => openTournament("registrations", id)} onSchedule={id => openTournament("schedules", id)} />;
      case "event-calendar": return <EventCalendar key={tournamentId ?? day ?? "all"} initialDate={day} audience="coach" initialTournament={tournamentId}
        onTournament={id => openTournament("tournaments", id)} onSchedule={id => openTournament("schedules", id)}
        onRegister={designation ? id => openTournament("registrations", id) : undefined} />;
      case "registrations": return <CoachRegistrations key={tournamentId ?? "all"} initialTournamentId={tournamentId}
        team={designation ? activeTeam : undefined} coach={user.name || user.email}
        apiEnabled={Boolean(user.apiRoles?.some(role => role === "HEAD_COACH" || role === "ASSISTANT_COACH"))}
        onTournaments={() => setView("tournaments")} />;
      case "schedules": return <CoachPublishedSchedules key={tournamentId ?? "all"} initialId={tournamentId}
        team={designation ? activeTeam.name : undefined} onTournament={id => openTournament("tournaments", id)} />;
      case "results": return designation ? <CoachResults team={activeTeam.name} /> : <p>No team is assigned to your account.</p>;
      case "promotions": return <CoachBeltPromotions team={assignedTeam} coach={user.email} />;
      case "rankings": return designation ? <CoachRankings team={activeTeam.name} /> : <p>No team is assigned to your account.</p>;
      case "analytics": return designation ? <CoachTeamAnalytics team={activeTeam.name} /> : <p>No team is assigned to your account.</p>;
      case "coach-profile": return <CoachProfile user={user} application={application} teams={affiliations} avatarUrl={avatarUrl}
        onTeam={team => { setTeamId(team.id); setView("team"); }} />;
      case "notifications": return <CoachNotifications items={notifications} readIds={readIds} team={assignedTeam?.name}
        onRead={markRead} onOpen={openNotification} />;
      case "settings": return <CoachSettingsView email={email} teamName={assignedTeam?.name} designation={designation} coachName={user.name || user.email} avatarUrl={avatarUrl} onAvatarChange={() => refreshRequests(value => value + 1)} />;
      default: return <DashboardView openCalendar={(day, tournamentId) => setPage({ view: "event-calendar", day, tournamentId })} requests={requests} setView={setView} pendingCount={pendingCount} coachName={user.name || user.email} avatarUrl={avatarUrl} />;
    }
  };

  return (
    <div className="role-theme-coach flex h-screen bg-gray-50 overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-col shrink-0">
        <Sidebar view={view} setView={setView} pendingCount={pendingCount} unreadCount={unreadCount} />
      </div>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative flex flex-col">
            <Sidebar view={view} setView={setView} pendingCount={pendingCount} unreadCount={unreadCount} mobile onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between shrink-0">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <MobileBrand role="Coach" />
            <div className="hidden min-w-0 min-[480px]:block">
              <p className="truncate font-semibold text-zinc-900 text-sm sm:text-base">{user.name}</p>
              <p className="truncate text-zinc-500 text-xs">{designation ? designation + " · " + activeTeam.name : "No assigned team"}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <UserGuide audience="coach" designation={designation} />
            <button
              onClick={() => setView("notifications")}
              aria-label={unreadCount ? "Notifications, " + unreadCount + " unread" : "Notifications"}
              className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 h-4 items-center justify-center rounded-full role-primary-bg px-1 text-[10px] font-bold leading-none text-white shadow-sm">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
            <RoleSwitcher user={user} avatarUrl={avatarUrl} onLogout={onLogout} onRoleSwitch={onRoleSwitch}
              detail={designation ? designation + " · " + activeTeam.name : "Coach"}
              onProfile={() => setView("coach-profile")} />
          </div>
        </header>

        {/* Page content */}
        <main ref={content} className="min-h-0 flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {affiliations.length > 1 && (
              <label className="mb-5 block text-sm font-medium text-zinc-700">Current team
                <select className="mt-1 block w-full max-w-sm rounded-xl border border-zinc-200 bg-white px-3 py-2"
                  value={activeTeam.id} onChange={e => setTeamId(Number(e.target.value))}>
                  {affiliations.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
                </select>
              </label>
            )}
            <TeamContext.Provider key={activeTeam.id} value={activeTeam}>{renderView()}</TeamContext.Provider>
            {createTeamOpen && isHeadCoach && <CreateTeamDialog teams={teams}
              coach={{ name: user.name || user.email, email }}
              onCreate={team => { onSaveTeam(team); setTeamId(team.id); setCreateTeamOpen(false); setPage({ view: "team" }); }}
              onClose={() => setCreateTeamOpen(false)} />}
          </div>
        </main>
      </div>
    </div>
  );
}
