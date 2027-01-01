import { defaultAthletePreferences, readAthletePreferences, type AthleteAccountPreferences } from "../lib/athleteSettings";
import { readCoachSettings } from "../lib/coachSettings";
import { publishedCompetitionSchedules } from "../lib/publishedResults";
import { publishedAthleteSchedule } from "../lib/matchSchedule";
import { requestsForTeam, saveRosterRequests, withdrawRosterRequest, type RosterJoinRequest } from "../lib/rosters";
import { Paginated } from "./Paginated";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "./ui/alert-dialog";
import { coachingStaff, type Team } from "../lib/teams";
import { AthleteBeltPromotion, athleteBeltSummary } from "./BeltPromotionViews";
import { BeltBadge } from "./BeltBadge";
import { beltRecordForEmail, beltRecordKey, readBeltRecords } from "../lib/beltPromotions";
import { athleteAge, athleteProfileDefaults, readAthleteProfile, removeAthleteProfileAvatar, saveAthleteProfile, saveAthleteProfileAvatar, type AthleteProfile, type AthleteProfileDetails } from "../lib/athleteProfiles";
import { dateFromKey, dateKey } from "../lib/tournamentCalendar";
import { athleteStandings, readPublishedRankings } from "../lib/publishedRankings";
import { teamPublishedResults } from "../lib/publishedResults";
import { createAthleteJoinRequestApi, getAthleteWorkspaceApi, toRosterJoinRequest, updateAthleteProfileApi, withdrawAthleteJoinRequestApi, type ApiAthleteJoinRequest } from "../lib/apiAthlete";
import { listNotificationsApi, markAllNotificationsReadApi, type ApiNotification } from "../lib/apiNotifications";
import { createContext, useContext, useEffect, useState } from "react";
import {
  LayoutDashboard, User, Users, Search, ClipboardList,
  Bell, Settings, LogOut, Menu, X, ChevronRight,
  MapPin, CheckCircle, Clock, Trophy, Pencil,
  AlertCircle, XCircle,
} from "lucide-react";
import { RoleSwitcher } from "./RoleSwitcher";
import { Brand, MobileBrand } from "./Brand";
import { UserGuide } from "./UserGuide";
import { EventCalendar, EventCalendarPreview } from "./EventCalendar";
import type { AuthUser, UserRole } from "./LoginPage";

const openAthleteDatePickerFromIcon = (event: React.MouseEvent<HTMLInputElement>) => {
  const input = event.currentTarget as HTMLInputElement & { showPicker?: () => void };
  const bounds = input.getBoundingClientRect();
  if (event.clientX - bounds.left <= 48) input.showPicker?.();
};

// ─── Types ────────────────────────────────────────────────────────────────────

type AthleteView = "dashboard" | "profile" | "my-team" | "find-team" | "join-requests" | "event-calendar" | "rankings" | "belt-progress" | "account";

interface AthleteDashboardProps {
  teams: Team[];
  user: AuthUser;
  onLogout: () => void;
  onRoleSwitch?: (role: UserRole) => void;
}

type JoinStatus = RosterJoinRequest["status"];

// ─── Mock Data ────────────────────────────────────────────────────────────────

type AthleteRequest = {
  id: string; requestId: number; teamId: number; team: string; coach: string; location: string;
  athleteId: string; requestDate: string; status: JoinStatus; apiId?: string;
};

const AthleteRequests = createContext<AthleteRequest[]>([]);

type AthleteNotification = { id: string; title: string; message: string; read: boolean };

// ─── Shared UI ────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Active: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    Pending: "bg-amber-100 text-amber-700 border border-amber-200",
    Accepted: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    Rejected: "bg-red-100 text-red-700 border border-red-200",
    Withdrawn: "bg-zinc-100 text-zinc-700 border border-zinc-200",
    "Accepting Members": "bg-blue-100 text-blue-700 border border-blue-200",
    Confirmed: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    "No Team": "bg-zinc-100 text-zinc-500 border border-zinc-200",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${map[status] ?? "bg-zinc-100 text-zinc-500"}`}>
      {status}
    </span>
  );
}

function AthleteAvatar({ name, src, size = "md" }: { name: string; src?: string; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "size-8 text-xs", md: "size-16 text-xl", lg: "size-12 text-sm" } as const;
  const initials = name.split(" ").filter(Boolean).map(part => part[0]).slice(0, 2).join("").toUpperCase() || "A";
  return <div className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-red-100 font-bold text-red-700 ${sizes[size]}`}>
    {src ? <img src={src} alt={`${name} profile picture`} className="size-full object-cover" /> : <span aria-hidden="true">{initials}</span>}
  </div>;
}

const athleteAvatarMaxBytes = 5 * 1024 * 1024;
const athleteAvatarTypes = new Set(["image/jpeg", "image/png"]);

function prepareAthleteAvatar(file: File) {
  if (!athleteAvatarTypes.has(file.type) || !/\.(jpe?g|png)$/i.test(file.name)) {
    throw new Error("Use a JPG, JPEG, or PNG image.");
  }
  if (file.size > athleteAvatarMaxBytes) throw new Error("Profile pictures must be 5 MB or smaller.");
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
        canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.86));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}


// ─── DASHBOARD VIEW ───────────────────────────────────────────────────────────

function DashboardView({ openCalendar, user, avatarUrl, setView }: { openCalendar: (day?: string, tournamentId?: string) => void; user: AuthUser; avatarUrl?: string; setView: (view: AthleteView) => void }) {
  const requests = useContext(AthleteRequests);
  const membership = requests.find(request => request.status === "Accepted");
  const pending = requests.find(request => request.status === "Pending");
  const declined = requests[0]?.status === "Rejected" ? requests[0] : undefined;

  const nextView = membership ? "my-team" : pending ? "join-requests" : "find-team";
  const primaryLabel = membership ? "View my team" : pending ? "Track request" : "Find a team";
  const belt = membership ? athleteBeltSummary(membership) : undefined;
  const links = [
    { view: "profile", label: "My profile", detail: "Update your competitor information", icon: User },
    { view: "join-requests", label: "Join request history", detail: requests.length ? `${requests.length} submitted` : "No requests submitted", icon: ClipboardList },
  ] as const;

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <AthleteAvatar name={user.name} src={avatarUrl} size="lg" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Athlete Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-600">Welcome, {user.name}.</p>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-zinc-200 border-t-4 border-t-red-600 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
              <Users aria-hidden="true" className="size-5 text-red-600" /> Team membership
            </h2>
            <StatusBadge status={membership ? "Active" : pending ? "Pending" : declined ? "Rejected" : "No Team"} />
          </div>
          <p className="mt-4 text-xl font-semibold text-zinc-900">
            {membership?.team ?? pending?.team ?? "You haven’t joined a team yet"}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">
            {membership ? `Coach ${membership.coach} submits your tournament entries.`
              : pending ? `Sent on ${pending.requestDate}. Coach ${pending.coach} is reviewing your request.`
              : declined ? `Your request to join ${declined.team} was declined. You can request to join another team.`
              : "Search for a team and submit a request for its coach to review."}
          </p>
          <button type="button" onClick={() => setView(nextView)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
            {primaryLabel} <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <h2 className="mb-2 font-semibold text-zinc-900">My records</h2>
          {links.map(({ view, label, detail, icon: Icon }) => (
            <button key={view} type="button" onClick={() => setView(view)}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-zinc-50">
              <Icon aria-hidden="true" className="size-5 shrink-0 text-red-600" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-zinc-900">{label}</span>
                <span className="block text-sm text-zinc-600">{detail}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-zinc-500" />
            </button>
          ))}
        </section>
      </div>

      {membership ? (
        <>
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
            <h2 className="font-semibold text-zinc-900">Competition and belt progress</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setView("rankings")}
                className="rounded-xl border border-zinc-200 p-4 text-left hover:bg-zinc-50">
                <span className="block text-sm font-semibold text-red-700">My results and ranking</span>
                <span className="mt-1 block text-sm text-zinc-600">View your published results and standings.</span>
              </button>
              <button type="button" onClick={() => setView("belt-progress")}
                className="rounded-xl border border-zinc-200 p-4 text-left hover:bg-zinc-50">
                <span className="block text-sm font-semibold text-red-700">My belt progress</span>
                <span className="mt-1 block text-sm text-zinc-600">
                  {belt ? <><BeltBadge belt={belt.rank} /> · {belt.status}</> : "No belt record is linked to this account."}
                </span>
              </button>
            </div>
          </section>
          <EventCalendarPreview onDay={day => openCalendar(day)} onEvent={id => openCalendar(undefined, id)} onOpen={() => setView("event-calendar")} />
        </>
      ) : (
        <p className="rounded-xl border border-zinc-200 bg-zinc-100 px-4 py-3 text-sm text-zinc-600">
          Your competition and belt progress views become available after a coach accepts your join request.
        </p>
      )}
    </div>
  );
}

function AthletePerformanceView({ membership }: { membership: AthleteRequest }) {
  const { athleteId, team } = membership;
  const [discipline, setDiscipline] = useState("");
  const results = teamPublishedResults(team).map(publication => ({
    ...publication,
    outcomes: publication.outcomes.filter(row => row.athleteId === athleteId),
    placements: publication.placements.filter(row => row.athleteId === athleteId),
  })).filter(publication => publication.outcomes.length || publication.placements.length)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const snapshot = readPublishedRankings();
  const ownsStanding = (standing: { athleteId?: string; team: string }) =>
    standing.athleteId === athleteId && standing.team.trim().toLowerCase() === team.trim().toLowerCase();
  const rankings = snapshot ? athleteStandings(snapshot).filter(ownsStanding) : [];
  const disciplines = [...new Set([
    ...rankings.map(row => row.discipline),
    ...results.flatMap(event => [...event.outcomes, ...event.placements].map(row => row.discipline)),
  ])].sort();
  const matchesDiscipline = (row: { discipline: string }) => !discipline || row.discipline === discipline;
  const shownRankings = rankings.filter(matchesDiscipline);
  const shownResults = results.map(event => ({
    ...event, outcomes: event.outcomes.filter(matchesDiscipline), placements: event.placements.filter(matchesDiscipline),
  })).filter(event => event.outcomes.length || event.placements.length);
  const medals = [1, 2, 3].map(place =>
    shownResults.reduce((count, event) => count + event.placements.filter(row => row.place === place).length, 0));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">My Results and Ranking</h1>
          <p className="mt-1 text-sm text-zinc-600">Published competition records for {team}.</p>
        </div>
        {disciplines.length > 1 && <label className="text-sm font-medium text-zinc-700">
          Discipline
          <select className="ml-2 rounded-lg border border-zinc-300 bg-white px-3 py-2"
            value={discipline} onChange={event => setDiscipline(event.target.value)}>
            <option value="">All disciplines</option>
            {disciplines.map(item => <option key={item}>{item}</option>)}
          </select>
        </label>}
      </header>
      <section className="rounded-2xl border border-zinc-200 border-t-4 border-t-red-600 bg-white p-5">
        <h2 className="font-semibold text-zinc-900">Current ranking</h2>
        <p className="mt-1 text-sm text-zinc-600">Rankings are calculated by division using points from final placements. Active points can decline over time.</p>
        {snapshot && <p className="mt-1 text-xs text-zinc-600">Published {new Date(snapshot.publishedAt).toLocaleDateString("en-PH", { dateStyle: "medium" })}</p>}
        {shownRankings.length ? (
          <Paginated count={shownRankings.length} filters={[discipline]}>{(start, end) => (
            <ul className="mt-3 divide-y divide-zinc-100">
              {shownRankings.slice(start, end).map(row => (
                <li key={`${row.discipline}:${row.division}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div><p className="font-semibold text-zinc-900">{row.division}</p><p className="text-zinc-600">{row.discipline}</p></div>
                  <p className="rounded-lg bg-red-50 px-3 py-2 font-semibold text-red-800">Rank {row.rank} · {row.points} active points</p>
                </li>
              ))}
            </ul>
          )}</Paginated>
        ) : <p className="mt-3 text-sm text-zinc-600">
          {discipline && rankings.length ? "No active ranking in this discipline." : "No active published ranking is linked to your roster record."}
        </p>}
      </section>
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900">Tournament results</h2>
        {!shownResults.length && <p className="mt-2 text-sm text-zinc-600">
          {discipline && results.length ? "No published results in this discipline." : "No published results are linked to your roster record."}
        </p>}
        {shownResults.length > 0 && <dl className="mt-3 grid grid-cols-3 gap-2">
          {["Gold", "Silver", "Bronze"].map((label, index) => <div key={label} className="rounded-lg bg-zinc-100 p-3">
            <dt className="text-xs text-zinc-600">{label}</dt><dd className="text-lg font-semibold text-zinc-900">{medals[index]}</dd>
          </div>)}
        </dl>}
        <Paginated count={shownResults.length} filters={[discipline]}>{(start, end) => (<>
          {shownResults.slice(start, end).map(event => (
            <details key={event.id} className="mt-3 rounded-xl border border-zinc-200 p-4 text-sm">
              <summary className="cursor-pointer font-semibold text-zinc-900">{event.tournament}</summary>
              {event.placements.length > 0 && <>
                <h3 className="mt-3 font-semibold">Final placements</h3>
                <ul className="mt-1 space-y-1 text-zinc-700">
                  {event.placements.map(row => (
                    <li key={`${row.discipline}:${row.division}`}>{row.division} · Place {row.place} · {row.points} points earned</li>
                  ))}
                </ul>
              </>}
              {event.outcomes.length > 0 && <>
                <h3 className="mt-3 font-semibold">Match and performance results</h3>
                <ul className="mt-1 divide-y divide-zinc-100">
                  {event.outcomes.map(row => (
                    <li key={row.activity} className="py-2 text-zinc-700">
                      <span className="block text-xs text-zinc-600">{row.date} · {row.division} · {row.round}</span>
                      {row.event === "Kyorugi" ? `${row.won ? "Win" : "Loss"} vs. ${row.opponent} (${row.scores.join("–")})` : `Score ${row.score}`}
                    </li>
                  ))}
                </ul>
              </>}
            </details>
          ))}
        </>)}</Paginated>
      </section>
    </div>
  );
}

// ─── PROFILE VIEW ─────────────────────────────────────────────────────────────

function ProfileView({ user, profile, onSave, setView, apiEnabled }: {
  user: AuthUser;
  profile?: AthleteProfile;
  onSave: (profile: AthleteProfile) => void;
  setView: (view: AthleteView) => void;
  apiEnabled?: boolean;
}) {
  const requests = useContext(AthleteRequests);
  const membership = requests.find(request => request.status === "Accepted");
  const pending = requests.find(request => request.status === "Pending");
  const saved = profile ?? athleteProfileDefaults(user.name);
  const [draft, setDraft] = useState<AthleteProfileDetails>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const athleteId = membership?.athleteId ?? profile?.id ?? requests[0]?.athleteId;
  const belt = (membership && readBeltRecords()[beltRecordKey(membership.teamId, membership.athleteId)]) ??
    beltRecordForEmail(user.email);
  const today = dateKey(new Date());
  const age = athleteAge(saved.birthdate, today);
  const fieldClass = "mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-red-600 focus:outline-red-600";

  function update(field: keyof AthleteProfileDetails, value: string) {
    setDraft(current => current && { ...current, [field]: value });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const weight = Number(draft.weightKg);
    if (!draft.name.trim() || athleteAge(draft.birthdate, today) === undefined ||
      !["Male", "Female"].includes(draft.gender) || !Number.isFinite(weight) || weight <= 0 || weight > 999.99) {
      setError("Enter a full name, valid birthdate, gender, and weight in kilograms.");
      return;
    }
    try {
      const updated = saveAthleteProfile(user.email, { ...draft, weightKg: String(weight) }, athleteId);
      if (apiEnabled) await updateAthleteProfileApi({
        fullName: draft.name,
        birthdate: draft.birthdate, gender: draft.gender, phone: draft.phone, address: draft.address,
        emergencyContact: draft.emergencyContact, weightKg: String(weight), division: draft.division,
      });
      onSave(updated);
      setDraft(undefined);
      setError("");
      setMessage("Profile saved.");
    } catch {
      setError("Could not save your profile. Check that browser storage is available and try again.");
    }
  }

  function field(label: string, key: keyof AthleteProfileDetails, options?: {
    type?: string; required?: boolean; max?: string; min?: string; step?: string;
  }) {
    return draft ? (
      <label className="block text-sm font-medium text-zinc-700">
        {label}
        <input className={fieldClass} type={options?.type ?? "text"} value={draft[key]}
          required={options?.required} max={options?.max} min={options?.min} step={options?.step}
          onClick={options?.type === "date" ? openAthleteDatePickerFromIcon : undefined}
          onChange={event => update(key, event.target.value)} />
      </label>
    ) : (
      <div>
        <dt className="text-sm text-zinc-600">{label}</dt>
        <dd className="mt-1 break-words text-sm font-medium text-zinc-900">
          {saved[key] ? (key === "birthdate" ? dateFromKey(saved.birthdate).toLocaleDateString("en-PH", { dateStyle: "long" }) : saved[key]) : "Not provided"}
        </dd>
      </div>
    );
  }

  function select(label: string, key: "gender" | "division", values: string[], required = false) {
    return draft ? (
      <label className="block text-sm font-medium text-zinc-700">
        {label}
        <select className={fieldClass} value={draft[key]} required={required}
          onChange={event => update(key, event.target.value)}>
          <option value="">Select {label.toLowerCase()}</option>
          {values.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
    ) : field(label, key);
  }

  const personFields = <>
    {field("Full name", "name", { required: true })}
    {field("Date of birth", "birthdate", { type: "date", max: today, required: true })}
    {select("Gender", "gender", ["Male", "Female"], true)}
    {field("Mobile number", "phone", { type: "tel" })}
    {field("Address", "address")}
    {field("Emergency contact", "emergencyContact")}
  </>;

  const competitionFields = <>
    {field("Weight (kg)", "weightKg", { type: "number", min: "0.01", max: "999.99", step: "0.01", required: true })}
    {select("Preferred discipline", "division", ["Kyorugi", "Poomsae"])}
  </>;

  const columns = "grid gap-4 sm:grid-cols-2";
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AthleteAvatar name={user.name} src={profile?.avatarDataUrl} size="lg" />
          <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">My Profile</h1>
          <p className="mt-1 text-sm text-zinc-600">Your competitor record is reused when your coach registers you for events.</p>
          </div>
        </div>
        {!draft && <button type="button" onClick={() => { setDraft({ ...saved }); setMessage(""); }}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
          <Pencil aria-hidden="true" className="size-4" /> Edit profile
        </button>}
      </header>
      {message && <p role="status" className="text-sm font-medium text-emerald-700">{message}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <form onSubmit={submit} className="space-y-4">
          <section className="rounded-2xl border border-zinc-200 border-t-4 border-t-red-600 bg-white p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Personal and contact details</h2>
            {draft ? <div className={columns}>{personFields}</div> : <dl className={columns}>{personFields}</dl>}
          </section>
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Competition details</h2>
            {draft ? <div className={columns}>{competitionFields}</div> : <dl className={columns}>{competitionFields}</dl>}
            <p className="mt-4 text-sm text-zinc-600">
              {age !== undefined && `Current age: ${age}. `}Your coach selects the division for each tournament.
            </p>
          </section>
          {draft && <>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Save changes</button>
              <button type="button" onClick={() => { setDraft(undefined); setError(""); }}
                className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">Cancel</button>
            </div>
          </>}
        </form>
        <aside className="space-y-4">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="font-semibold text-zinc-900">Athlete record</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="text-zinc-600">Sign-in email</dt><dd className="break-all font-medium">{user.email}</dd></div>
              <div><dt className="text-zinc-600">Athlete ID</dt><dd className="break-all font-medium">{athleteId ?? "Assigned when you save your profile"}</dd></div>
              <div><dt className="text-zinc-600">Official belt rank</dt><dd className="font-medium">{belt ? <BeltBadge belt={belt.belt} /> : "No official belt record"}</dd></div>
              {profile?.beltClaim && <div>
                <dt className="text-zinc-600">Declared belt rank</dt>
                <dd className="font-medium"><BeltBadge belt={profile.beltClaim.rank} /> · {profile.beltClaim.status}</dd>
                {profile.beltClaim.reviewNotes && <p className="mt-1 text-xs text-zinc-600">{profile.beltClaim.reviewNotes}</p>}
              </div>}
            </dl>
          </section>
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-zinc-900">Team affiliation</h2>
              <StatusBadge status={membership ? "Active" : pending ? "Pending" : "No Team"} />
            </div>
            {(membership ?? pending) && <p className="mt-2 text-sm text-zinc-700">
              {(membership ?? pending)?.team} · Coach {(membership ?? pending)?.coach}
            </p>}
            <button type="button" onClick={() => setView(membership ? "my-team" : pending ? "join-requests" : "find-team")}
              className="mt-3 text-sm font-semibold text-red-700 hover:underline">
              {membership ? "View my team" : pending ? "Track join request" : "Find a team"}
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}

// ─── MY TEAM VIEW ─────────────────────────────────────────────────────────────

function MyTeamView({ setView, onWithdraw }: {
  setView: (view: AthleteView) => void;
  onWithdraw: (request: AthleteRequest) => boolean | Promise<boolean>;
}) {
  const requests = useContext(AthleteRequests);
  const membership = requests.find(request => request.status === "Accepted");
  const pending = requests.find(request => request.status === "Pending");
  const current = membership ?? pending;
  const latest = requests[0];
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function confirmWithdrawal(request: AthleteRequest) {
    setNotice("");
    setError("");
    try {
      if (await onWithdraw(request)) {
        setNotice("Request withdrawn. You can now request to join a team.");
      } else {
        setError("This request has already changed. Check Join Requests for its current status.");
      }
    } catch {
      setError("Could not withdraw the request. Check that browser storage is available and try again.");
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">My Team</h1>
        <p className="mt-1 text-sm text-zinc-600">Check your team affiliation and what you can do next.</p>
      </header>
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 bg-zinc-50 px-5 py-4 sm:px-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <Users aria-hidden="true" className="size-5 text-red-600" /> Team affiliation
          </h2>
          <StatusBadge status={membership ? "Active" : pending ? "Pending" : "No Team"} />
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <p className="text-xl font-bold text-zinc-900">{current?.team ?? "You haven’t joined a team yet"}</p>
            <p className="mt-1 text-sm text-zinc-600">
              {membership ? "Your coach accepted your request and added you to the team roster."
                : pending ? "Your request is awaiting a coach’s decision."
                : "Find a team and submit a membership request for its coach to review."}
            </p>
          </div>
          {current ? (
            <dl className="grid gap-4 rounded-xl border border-zinc-200 p-4 text-sm sm:grid-cols-3">
              <div><dt className="text-zinc-600">Head coach</dt><dd className="mt-1 font-medium text-zinc-900">{current.coach}</dd></div>
              <div><dt className="text-zinc-600">Location</dt><dd className="mt-1 font-medium text-zinc-900">{current.location || "Unavailable"}</dd></div>
              <div><dt className="text-zinc-600">Request submitted</dt><dd className="mt-1 font-medium text-zinc-900">{current.requestDate}</dd></div>
            </dl>
          ) : latest && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-700">
              <span>Latest request · {latest.team}</span>
              <StatusBadge status={latest.status} />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setView(membership ? "event-calendar" : pending ? "join-requests" : "find-team")}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
              {membership ? "View event calendar" : pending ? "Track join request" : "Find a team"}
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
            {pending && !membership && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button type="button" className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">
                    Withdraw request
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Withdraw your join request?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Your request to join {pending.team} will be removed from the coach’s review queue and marked Withdrawn in your history.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep request</AlertDialogCancel>
                    <AlertDialogAction className="bg-red-600 text-white hover:bg-red-700" onClick={() => confirmWithdrawal(pending)}>
                      Withdraw request
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
          {membership && <p className="text-sm text-zinc-600">Ask your coach about tournament entries. Your coach registers you directly.</p>}
        </div>
      </section>
      {!pending && requests.length > 0 && (
        <button type="button" onClick={() => setView("join-requests")}
          className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm font-semibold text-red-700 hover:underline">
          <ClipboardList aria-hidden="true" className="size-4" /> View join request history
        </button>
      )}
    </div>
  );
}

// ─── FIND TEAM VIEW ───────────────────────────────────────────────────────────

function FindTeamView({ teams, user, setView, onRequest, apiEnabled }: {
  teams: Team[]; user: AuthUser; setView: (view: AthleteView) => void; onRequest: () => void; apiEnabled?: boolean;
}) {
  const requests = useContext(AthleteRequests);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const membership = requests.find(request => request.status === "Accepted");
  const pending = requests.find(request => request.status === "Pending");
  const terms = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const filtered = teams.filter(team => {
    if (!readCoachSettings(team.headCoach.email).discoverable) return false;
    const searchable = [team.name, team.location, ...coachingStaff(team).map(coach => coach.name)]
      .join(" ").toLocaleLowerCase();
    return terms.every(term => searchable.includes(term));
  }).sort((a, b) => a.name.localeCompare(b.name));

  async function sendRequest(team: Team) {
    setError("");
    if (!readCoachSettings(team.headCoach.email).discoverable) {
      setError("This team is no longer accepting requests through team search.");
      return;
    }
    const athleteEmail = user.email.trim().toLowerCase();
    const ownRequests = teams.flatMap(item => requestsForTeam(item.id))
      .filter(request => request.athleteEmail?.trim().toLowerCase() === athleteEmail);
    if (ownRequests.some(request => request.status === "Pending" || request.status === "Accepted")) {
      onRequest();
      return;
    }

    try {
      if (apiEnabled) {
        await createAthleteJoinRequestApi(team.id);
        onRequest();
        return;
      }
      const existing = requestsForTeam(team.id);
      const profile = readAthleteProfile(athleteEmail);
      const id = Math.max(0, ...existing.map(request => request.id)) + 1;
      saveRosterRequests(team.id, [...existing, {
        id,
        athleteEmail,
        name: profile?.name ?? user.name,
        athleteId: profile?.id ?? ownRequests[0]?.athleteId ?? `ATH-J${team.id}-${id}`,
        gender: profile?.gender || "Not provided",
        age: athleteAge(profile?.birthdate ?? "") ?? null,
        category: profile?.division ? `Not provided – ${profile.division}` : "Not provided",
        requestDate: new Date().toLocaleDateString("en-PH", { dateStyle: "medium" }),
        status: "Pending",
      }]);
      onRequest();
    } catch {
      setError("Could not send your request. Check that browser storage is available and try again.");
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Find a Team</h1>
        <p className="mt-1 text-sm text-zinc-600">Find a coach’s team and request to join. The coach’s decision confirms your membership.</p>
      </header>

      {(membership || pending) && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-zinc-900">{membership ? "Your current team" : "Join request awaiting review"}</h2>
              <StatusBadge status={membership ? "Active" : "Pending"} />
            </div>
            <p className="mt-1 text-sm text-zinc-600">{membership?.team ?? pending?.team}</p>
          </div>
          <button type="button" onClick={() => setView(membership ? "my-team" : "join-requests")}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
            {membership ? "View my team" : "Track request"}
          </button>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-zinc-200 border-t-4 border-t-red-600 bg-white">
        <div className="border-b border-zinc-200 p-5">
          <label htmlFor="athlete-team-search" className="text-sm font-semibold text-zinc-900">Search by team, coach, or location</label>
          <div className="relative mt-2 max-w-xl">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
            <input id="athlete-team-search" type="search" value={search} onChange={event => setSearch(event.target.value)}
              className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-3 text-sm text-zinc-900 focus:border-red-600 focus:outline-red-600" />
          </div>
          <p role="status" className="mt-2 text-sm text-zinc-600">{filtered.length} {filtered.length === 1 ? "team" : "teams"} found</p>
        </div>

        {error && <p role="alert" className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-800">{error}</p>}
        {filtered.length > 0 ? (
          <Paginated count={filtered.length} filters={[search]}>{(start, end) => (
            <ul className="divide-y divide-zinc-100">
              {filtered.slice(start, end).map(team => {
                const previous = requests.find(request => request.teamId === team.id);
                return (
                  <li key={team.id} className="flex flex-wrap items-start justify-between gap-4 p-5 sm:items-center">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="break-words font-semibold text-zinc-900">{team.name}</h2>
                        {previous && <StatusBadge status={previous.status} />}
                      </div>
                      <p className="flex items-start gap-1.5 text-sm text-zinc-600">
                        <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{team.location || "Location unavailable"}
                      </p>
                      <p className="text-sm text-zinc-700">Head coach · {team.headCoach.name}</p>
                      {team.assistants.length > 0 && <p className="text-sm text-zinc-600">
                        {team.assistants.length === 1 ? "Assistant coach" : "Assistant coaches"} · {team.assistants.map(coach => coach.name).join(", ")}
                      </p>}
                    </div>
                    {!membership && !pending && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <button type="button" aria-label={`Request to join ${team.name}`}
                            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
                            Request to join
                          </button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Request to join {team.name}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Your request will appear in Join Requests as Pending while Coach {team.headCoach.name} reviews it.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction className="bg-red-600 text-white hover:bg-red-700" onClick={() => sendRequest(team)}>
                              Send request
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </li>
                );
              })}
            </ul>
          )}</Paginated>
        ) : (
          <div className="p-6 text-sm text-zinc-600">
            {teams.length ? "No teams match your search." : "No teams are available to browse yet."}
            {terms.length > 0 && <button type="button" onClick={() => setSearch("")} className="ml-2 font-semibold text-red-700 hover:underline">
              Clear search
            </button>}
          </div>
        )}
      </section>
    </div>
  );
}

// ─── JOIN REQUESTS VIEW ───────────────────────────────────────────────────────

function JoinRequestsView() {
  const requests = useContext(AthleteRequests);
  const [filterStatus, setFilterStatus] = useState("All");
  const filtered = filterStatus === "All" ? requests : requests.filter((r) => r.status === filterStatus);

  const statusIcon: Record<JoinStatus, React.ElementType> = {
    Pending: Clock,
    Accepted: CheckCircle,
    Rejected: XCircle,
    Withdrawn: XCircle,
  };
  const statusBg: Record<JoinStatus, string> = {
    Pending: "bg-amber-50",
    Accepted: "bg-emerald-50",
    Rejected: "bg-red-50",
    Withdrawn: "bg-zinc-50",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Join Requests</h1>
        <p className="text-zinc-500 text-sm mt-0.5">Track the status of your team membership requests</p>
      </div>

      <div className="flex w-fit flex-wrap gap-1 rounded-xl bg-gray-100 p-1">
        {["All", "Pending", "Accepted", "Rejected", "Withdrawn"].map((s) => (
          <button key={s} aria-pressed={filterStatus === s} onClick={() => setFilterStatus(s)}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${filterStatus === s ? "bg-white shadow-sm text-gray-800" : "text-gray-500 hover:text-gray-700"}`}>
            {s}
          </button>
        ))}
      </div>

      <Paginated count={filtered.length} filters={[filterStatus]}>{(start, end) => (
        <div className="space-y-4">
          {filtered.slice(start, end).map((req) => {
            const Icon = statusIcon[req.status];
            const bg = statusBg[req.status];
            return (
              <div key={req.id} className={`rounded-2xl border border-zinc-200 p-6 ${bg}`}>
                <div className="flex items-start gap-4">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-zinc-600">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h3 className="font-bold text-zinc-900">{req.team}</h3>
                      <StatusBadge status={req.status} />
                    </div>
                    <p className="text-zinc-600 text-sm">Coach: {req.coach}</p>
                    <p className="text-zinc-500 text-xs flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3" />{req.location}</p>
                    <p className="text-zinc-400 text-xs mt-1">Request submitted {req.requestDate}</p>
                    {req.status === "Pending" && (
                      <p className="text-amber-700 text-xs mt-2 font-medium">Awaiting coach review.</p>
                    )}
                    {req.status === "Accepted" && (
                      <p className="text-emerald-700 text-xs mt-2 font-medium">Your team membership has been confirmed! You are now part of {req.team}.</p>
                    )}
                    {req.status === "Rejected" && (
                      <div className="mt-2">
                        <p className="text-red-700 text-xs font-medium">Your request was not accepted by the coach.</p>
                      </div>
                    )}
                    {req.status === "Withdrawn" && <p className="mt-2 text-xs font-medium text-zinc-600">You withdrew this request before a coach decision.</p>}
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center text-zinc-400">
              <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-30" />
              No {filterStatus !== "All" ? filterStatus.toLowerCase() : ""} requests found.
            </div>
          )}
        </div>
      )}</Paginated>

      {/* Info box */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
        <p className="text-blue-700 text-sm leading-relaxed">
          Your account is <strong>active immediately</strong> after registration. Team affiliation is separate — you must request to join a team, and the coach must accept before you are officially part of their roster.
        </p>
      </div>
    </div>
  );
}

// ─── ACCOUNT VIEW ─────────────────────────────────────────────────────────────

function LegacyAccountView({ onLogout, notifications, markAllRead }: {
  onLogout: () => void; notifications: AthleteNotification[]; markAllRead: () => void;
}) {
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Account</h1>
        <p className="text-zinc-500 text-sm mt-0.5">Notifications and account settings</p>
      </div>

      {/* Notifications */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-zinc-800">Notifications</h3>
            {unread > 0 && <span className="w-5 h-5 bg-red-600 text-white text-xs font-bold rounded-full flex items-center justify-center">{unread}</span>}
          </div>
          {unread > 0 && <button onClick={markAllRead} className="text-xs text-red-600 hover:text-red-700 font-medium transition-colors">Mark all read</button>}
        </div>
        <div className="divide-y divide-gray-50">
          {!notifications.length && <p className="px-5 py-4 text-sm text-zinc-600">No notifications yet.</p>}
          {notifications.map((n) => (
              <div key={n.id} className={`flex gap-4 px-5 py-4 ${n.read ? "" : "bg-amber-50/40"}`}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-red-50 text-red-600">
                  <ClipboardList className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`font-semibold text-sm ${n.read ? "text-zinc-600" : "text-zinc-900"}`}>{n.title}</p>
                    {!n.read && <span className="w-2 h-2 bg-red-500 rounded-full shrink-0" />}
                  </div>
                  <p className="text-sm text-zinc-500 mt-0.5">{n.message}</p>
                </div>
              </div>
          ))}
        </div>
      </div>

      {/* Settings */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h3 className="font-semibold text-zinc-800 mb-4">Account Settings</h3>
        <div className="space-y-2">
          {["Change Password", "Update Email Address", "Notification Preferences"].map((action) => (
            <button key={action} className="w-full text-left px-4 py-3 border border-gray-200 rounded-xl text-sm text-zinc-700 hover:bg-gray-50 transition-colors">
              {action}
            </button>
          ))}
          <button
            onClick={onLogout}
            className="w-full text-left px-4 py-3 border border-red-200 rounded-xl text-sm text-red-600 hover:bg-red-50 transition-colors font-medium flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── SIDEBAR ─────────────────────────────────────────────────────────────────


function AccountView({ onLogout, notifications, markAllRead, userEmail, userName, profile, onAvatarChange, onPreferencesChange }: {
  onPreferencesChange: () => void;
  onLogout: () => void; notifications: AthleteNotification[]; markAllRead: () => void; userEmail: string;
  userName: string;
  profile?: AthleteProfile; onAvatarChange: (profile: AthleteProfile) => void;
}) {
  const unread = notifications.filter((n) => !n.read).length;
  const [preferences, setPreferences] = useState<AthleteAccountPreferences>(() => readAthletePreferences(userEmail));
  const [notice, setNotice] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarDataUrl);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState("");
  const [avatarError, setAvatarError] = useState("");
  function update<K extends keyof AthleteAccountPreferences>(key: K, value: AthleteAccountPreferences[K]) {
    setPreferences(current => ({ ...current, [key]: value }));
    setNotice("");
  }
  function save() {
    try {
      localStorage.setItem(`tkd-region-v-athlete-settings:${userEmail}`, JSON.stringify(preferences));
      onPreferencesChange();
      setNotice("Account preferences saved for this browser preview.");
    } catch {
      setNotice("Could not save preferences. Check browser storage and try again.");
    }
  }
  function reset() {
    setPreferences(defaultAthletePreferences);
    setNotice("Default preferences restored. Select Save preferences to keep them.");
  }
  async function uploadAvatar(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarBusy(true);
    setAvatarMessage("");
    setAvatarError("");
    try {
      const dataUrl = await prepareAthleteAvatar(file);
      const updated = saveAthleteProfileAvatar(userEmail, dataUrl);
      setAvatarUrl(updated.avatarDataUrl);
      onAvatarChange(updated);
      setAvatarMessage("Profile picture updated.");
    } catch (failure) {
      setAvatarError(failure instanceof Error ? failure.message : "Profile picture could not be saved.");
    } finally {
      setAvatarBusy(false);
    }
  }
  function removeAvatar() {
    if (!avatarUrl) return;
    setAvatarBusy(true);
    setAvatarMessage("");
    setAvatarError("");
    try {
      const updated = removeAthleteProfileAvatar(userEmail);
      setAvatarUrl(undefined);
      onAvatarChange(updated);
      setAvatarMessage("Profile picture removed. Your default avatar is now shown.");
    } catch (failure) {
      setAvatarError(failure instanceof Error ? failure.message : "Profile picture could not be removed.");
    } finally {
      setAvatarBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Account Settings</h1><p className="mt-1 text-sm text-zinc-600">Manage athlete notifications, privacy, and sign-in access.</p></header>
      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <AthleteAvatar name={userName} src={avatarUrl} size="md" />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-zinc-800">Profile picture</h2>
            <p className="mt-1 text-sm text-zinc-500">Use a clear photo for your athlete profile and navigation avatar.</p>
            <p className="mt-1 text-xs text-zinc-500">JPG, JPEG or PNG · maximum 5 MB</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className={`inline-flex cursor-pointer items-center rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 ${avatarBusy ? "pointer-events-none opacity-60" : ""}`}>
            {avatarBusy ? "Saving picture…" : avatarUrl ? "Change picture" : "Upload picture"}
            <input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" className="sr-only" disabled={avatarBusy} onChange={uploadAvatar} />
          </label>
          {avatarUrl && <button type="button" disabled={avatarBusy} onClick={removeAvatar} className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">Remove picture</button>}
        </div>
        {avatarMessage && <p role="status" className="mt-3 text-sm text-emerald-700">{avatarMessage}</p>}
        {avatarError && <p role="alert" className="mt-3 text-sm text-red-700">{avatarError}</p>}
      </section>
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4"><div><h2 className="font-semibold text-zinc-800">Notifications</h2><p className="mt-0.5 text-sm text-zinc-500">{unread ? `${unread} unread update${unread === 1 ? "" : "s"}` : "You are caught up."}</p></div>{unread > 0 && <button type="button" onClick={markAllRead} className="text-sm font-semibold text-red-600 hover:text-red-700">Mark all read</button>}</div>
        <Paginated count={notifications.length}>{(start, end) => (
          <div className="divide-y divide-gray-50">{!notifications.length && <p className="px-5 py-5 text-sm text-zinc-600">No notifications yet.</p>}{notifications.slice(start, end).map((n) => <div key={n.id} className={`flex gap-4 px-5 py-4 ${n.read ? "" : "bg-amber-50/40"}`}><div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><ClipboardList className="size-4" /></div><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p className={`text-sm font-semibold ${n.read ? "text-zinc-600" : "text-zinc-900"}`}>{n.title}</p>{!n.read && <span className="size-2 shrink-0 rounded-full bg-red-500" />}</div><p className="mt-0.5 text-sm text-zinc-500">{n.message}</p></div></div>)}</div>
        )}</Paginated>
      </section>
      <form onSubmit={event => { event.preventDefault(); save(); }} className="space-y-4">
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6"><h2 className="font-semibold text-zinc-800">Notification preferences</h2><p className="mt-1 text-sm text-zinc-500">Choose which updates are highlighted in your athlete workspace.</p><div className="mt-4 divide-y divide-gray-100">{([["joinRequests", "Team join-request updates", "Status changes from coaches when you request to join a team."], ["competitionUpdates", "Competition schedule and result updates", "Changes to tournament schedules, matches, and published results."], ["beltUpdates", "Belt progress updates", "Promotion event and verification updates from your coach."]] as const).map(([key, label, detail]) => <label key={key} className="flex cursor-pointer items-start gap-3 py-3 first:pt-0 last:pb-0"><input type="checkbox" checked={preferences[key]} onChange={event => update(key, event.target.checked)} className="mt-1 size-4 accent-red-700" /><span><span className="block text-sm font-medium text-zinc-800">{label}</span><span className="block text-xs text-zinc-500">{detail}</span></span></label>)}</div></section>
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6"><h2 className="font-semibold text-zinc-800">Profile visibility</h2><p className="mt-1 text-sm text-zinc-500">These preferences are simulated in the browser preview.</p><div className="mt-4 divide-y divide-gray-100">{([["publicProfile", "Show my athlete profile publicly", "Include me in the guest Athletes directory and team roster. Published match records and rankings remain visible."], ["discoverable", "Show profile details on join requests", "Share age, gender and division on requests. Coaches still see your name and athlete ID."]] as const).map(([key, label, detail]) => <label key={key} className="flex cursor-pointer items-start gap-3 py-3 first:pt-0 last:pb-0"><input type="checkbox" checked={preferences[key]} onChange={event => update(key, event.target.checked)} className="mt-1 size-4 accent-red-700" /><span><span className="block text-sm font-medium text-zinc-800">{label}</span><span className="block text-xs text-zinc-500">{detail}</span></span></label>)}</div></section>
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6"><h2 className="font-semibold text-zinc-800">Sign-in account</h2><p className="mt-1 text-sm text-zinc-500">Your email is used to identify your athlete record and cannot be changed in this preview.</p><p className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-800 [overflow-wrap:anywhere]">{userEmail}</p><p className="mt-3 text-xs text-zinc-500">Password recovery and email changes will use the unified sign-in flow when backend authentication is connected.</p></section>
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={reset} className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">Restore defaults</button><button type="submit" className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Save preferences</button><button type="button" onClick={onLogout} className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"><LogOut className="size-4" />Sign out</button></div>
      </form>
    </div>
  );
}

const navGroups: { label: string | null; items: { id: AthleteView; label: string; icon: React.ElementType }[] }[] = [
  { label: null, items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  { label: "Profile", items: [{ id: "profile", label: "My Profile", icon: User }] },
  { label: "Team", items: [
    { id: "my-team", label: "My Team", icon: Users },
    { id: "find-team", label: "Find a Team", icon: Search },
    { id: "join-requests", label: "Join Requests", icon: ClipboardList },
  ] },
  { label: "Competition", items: [{ id: "event-calendar", label: "Event Calendar", icon: Trophy }, { id: "rankings", label: "My Results and Ranking", icon: Trophy }, { id: "belt-progress", label: "My Belt Progress", icon: Trophy }] },
  { label: "Account", items: [{ id: "account", label: "Account Settings", icon: Settings }] },
];

function Sidebar({
  view, setView, pendingCount, hasMembership, mobile, onClose,
}: {
  view: AthleteView;
  setView: (v: AthleteView) => void;
  pendingCount: number;
  hasMembership: boolean;
  mobile?: boolean;
  onClose?: () => void;
}) {
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(["Profile", "Team", "Competition", "Account"]),
  );
  const toggleGroup = (label: string) => {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };
  return (
    <div className={`flex flex-col ${mobile ? "w-72" : "w-60"} h-full bg-zinc-950 border-r border-zinc-800`}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-zinc-800">
        <Brand inverse subtitle="Athlete Portal" />
        {mobile && onClose && (
          <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-4">
        {navGroups.filter(group => hasMembership || group.label !== "Competition").map((group, groupIndex) => <div key={group.label ?? groupIndex}>
          {group.label && <button
            type="button"
            onClick={() => toggleGroup(group.label!)}
            aria-expanded={!collapsedGroups.has(group.label)}
            className="mb-1.5 flex w-full items-center justify-between rounded-md px-3 py-1 text-left text-xs font-semibold uppercase tracking-widest text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-zinc-300"
          >
            <span>{group.label}</span>
            <ChevronRight className={`size-3.5 transition-transform ${collapsedGroups.has(group.label) ? "" : "rotate-90"}`} />
          </button>}
          <div className={`space-y-0.5 ${collapsedGroups.has(group.label ?? "") ? "hidden" : ""}`}>
          {group.items.map(({ id, label, icon: Icon }) => {
          const badge = id === "join-requests" ? pendingCount : 0;
          return (
            <button key={id} onClick={() => { setView(id); onClose?.(); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${view === id ? "bg-red-600/15 text-red-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800/60"}`}>
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4" />{label}
              </span>
              {badge > 0 && (
                <span className="w-5 h-5 bg-red-600 text-white text-xs font-bold rounded-full flex items-center justify-center">{badge}</span>
              )}
            </button>
          );
          })}
          </div>
        </div>)}
      </nav>

    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export function AthleteDashboard({ teams, user, onLogout, onRoleSwitch }: AthleteDashboardProps) {
  const [{ view, day, tournamentId }, setPage] = useState<{ view: AthleteView; day?: string; tournamentId?: string }>({ view: "dashboard" });
  const setView = (view: AthleteView) => setPage({ view });
  const [mobileOpen, setMobileOpen] = useState(false);
  const readKey = "tkd-athlete-notifications-read:" + user.email.trim().toLowerCase();
  const [readError, setReadError] = useState("");
  const readNotifications = new Set<string>();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(readKey) ?? "[]");
    if (Array.isArray(stored)) stored.forEach(id => { if (typeof id === "string") readNotifications.add(id); });
  } catch { /* Keep alerts unread when storage is unavailable. */ }

  const [, refreshRequests] = useState(0);
  const [apiRefresh, setApiRefresh] = useState(0);
  const apiEnabled = Boolean(user.apiRoles?.includes("ATHLETE"));
  const email = user.email.trim().toLowerCase();
  const [remoteRequests, setRemoteRequests] = useState<ApiAthleteJoinRequest[]>([]);
  const [remoteNotifications, setRemoteNotifications] = useState<ApiNotification[]>([]);
  useEffect(() => {
    if (!apiEnabled) {
      setRemoteRequests([]);
      return;
    }
    let mounted = true;
    getAthleteWorkspaceApi().then(workspace => {
      if (!mounted) return;
      setRemoteRequests(workspace.requests);
      if (workspace.profile) {
        const current = readAthleteProfile(email);
        saveAthleteProfile(email, {
          name: current?.name ?? workspace.account.fullName,
          birthdate: workspace.profile.birthdate,
          gender: workspace.profile.gender,
          phone: workspace.profile.phone,
          address: workspace.profile.address,
          emergencyContact: workspace.profile.emergencyContact,
          weightKg: workspace.profile.weightKg,
          division: workspace.profile.division,
        }, current?.id ?? workspace.profile.id);
      }
    }).catch(() => {
      if (mounted) setRemoteRequests([]);
    });
    return () => { mounted = false; };
  }, [apiEnabled, email, apiRefresh]);
  useEffect(() => {
    if (!apiEnabled) {
      setRemoteNotifications([]);
      return;
    }
    let mounted = true;
    listNotificationsApi().then(items => { if (mounted) setRemoteNotifications(items); }).catch(() => { if (mounted) setRemoteNotifications([]); });
    return () => { mounted = false; };
  }, [apiEnabled, email, apiRefresh]);
  useEffect(() => {
    const refresh = () => refreshRequests(value => value + 1);
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const profile = readAthleteProfile(email);
  const displayUser = { ...user, name: profile?.name ?? user.name };
  const localRequests = teams.flatMap(team => requestsForTeam(team.id)
    .filter(request => request.athleteEmail?.trim().toLowerCase() === email)
    .map(request => ({
      ...request, id: `${team.id}:${request.id}`, requestId: request.id, teamId: team.id, team: team.name,
      coach: team.headCoach.name, location: team.location,
    }))).sort((a, b) => (Date.parse(b.requestDate) || 0) - (Date.parse(a.requestDate) || 0) ||
      b.requestId - a.requestId);
  const apiMappedRequests = remoteRequests.map((request, index) => {
    const local = toRosterJoinRequest(request, index);
    return {
      ...local,
      id: `api:${request.id}`,
      requestId: local.id,
      teamId: request.teamId,
      team: request.team.name,
      coach: request.team.headCoach.name,
      location: request.team.location,
    } satisfies AthleteRequest;
  });
  const requestMap = new Map<string, AthleteRequest>();
  for (const request of [...apiMappedRequests, ...localRequests]) {
    const key = request.apiId ? `api:${request.apiId}` : `${request.teamId}:${request.athleteId}`;
    if (!requestMap.has(key)) requestMap.set(key, request);
  }
  const requests = [...requestMap.values()].sort((a, b) => (Date.parse(b.requestDate) || 0) - (Date.parse(a.requestDate) || 0) || b.requestId - a.requestId);
  const pendingCount = requests.filter((r) => r.status === "Pending").length;
  const membership = requests.find(request => request.status === "Accepted");
  const competitionView = view === "event-calendar" || view === "belt-progress" || view === "rankings";
  const currentView = competitionView && !membership ? "dashboard" : view;
  const preferences = readAthletePreferences(email);
  const notifications: AthleteNotification[] = remoteNotifications.map(item => ({
    id: `api:${item.id}`,
    title: item.title,
    message: item.message,
    read: item.read,
  }));
  if (preferences.joinRequests) requests.forEach(request => {
    const id = `${email}:${request.id}:${request.status}`;
    notifications.push({
      id, title: `Join request ${request.status.toLowerCase()}`,
      message: `${request.team} · Requested ${request.requestDate}`,
      read: readNotifications.has(id),
    });
  });
  function addUpdate(id: string, title: string, message: string) {
    notifications.push({ id, title, message, read: readNotifications.has(id) });
  }
  if (membership && preferences.competitionUpdates) {
    for (const [id, event] of Object.entries(publishedCompetitionSchedules())) {
      if (publishedAthleteSchedule(event, membership).length) {
        addUpdate(`schedule:${id}:${event.publishedAt}`, "Match schedule published", event.tournament);
      }
    }
    for (const event of teamPublishedResults(membership.team)) {
      if (event.outcomes.some(row => row.athleteId === membership.athleteId)) {
        addUpdate(`results:${event.id}:${event.publishedAt}`, "Competition results published", event.tournament);
      }
    }
  }
  if (preferences.beltUpdates) {
    const claim = profile?.beltClaim;
    if (claim) addUpdate(`belt:${claim.submittedAt}:${claim.status}`, claim.status, claim.rank);
    const record = membership && readBeltRecords()[beltRecordKey(membership.teamId, membership.athleteId)];
    for (const item of record?.applications ?? []) {
      const status = !item.decision ? "submitted" : item.decision.approved ? "approved" : "declined";
      addUpdate(`promotion:${item.submitted.at}:${item.decision?.at}`, "Belt promotion " + status, item.target);
    }
  }
  function markAllRead() {
    try {
      notifications.forEach(item => readNotifications.add(item.id));
      localStorage.setItem(readKey, JSON.stringify([...readNotifications]));
      if (remoteNotifications.length) void markAllNotificationsReadApi();
      setReadError("");
      refreshRequests(value => value + 1);
    } catch {
      setReadError("Could not save read status. Check browser storage and try again.");
    }
  }
  const unreadNotificationCount = notifications.filter(notification => !notification.read).length;

  const renderView = () => {
    switch (currentView) {
      case "dashboard": return <DashboardView openCalendar={(day, tournamentId) => setPage({ view: "event-calendar", day, tournamentId })} user={displayUser} avatarUrl={profile?.avatarDataUrl} setView={setView} />;
      case "profile": return <ProfileView key={email} user={displayUser} profile={profile} apiEnabled={apiEnabled} setView={setView}
        onSave={() => refreshRequests(value => value + 1)} />;
      case "my-team": return <MyTeamView setView={setView} onWithdraw={async request => {
        if (apiEnabled && request.apiId) {
          try {
            await withdrawAthleteJoinRequestApi(request.apiId);
            setApiRefresh(value => value + 1);
            refreshRequests(value => value + 1);
            return true;
          } catch {
            return false;
          }
        }
        const withdrawn = withdrawRosterRequest(request.teamId, request.requestId, email);
        refreshRequests(value => value + 1);
        return withdrawn;
      }} />;
      case "find-team": return <FindTeamView teams={teams} user={user} apiEnabled={apiEnabled} setView={setView}
        onRequest={() => { setApiRefresh(value => value + 1); refreshRequests(value => value + 1); setView("join-requests"); }} />;
      case "join-requests": return <JoinRequestsView />;
      case "event-calendar": return membership && <EventCalendar key={tournamentId ?? day ?? "all"} initialDate={day} initialTournament={tournamentId} audience="athlete" athlete={membership} />;
      case "belt-progress": return membership && <AthleteBeltPromotion membership={membership} />;
      case "rankings": return membership && <AthletePerformanceView membership={membership} />;
      case "account": return <>
        {readError && <p role="alert" className="text-sm text-red-700">{readError}</p>}
        <AccountView userEmail={email} userName={displayUser.name} profile={profile} onAvatarChange={() => refreshRequests(value => value + 1)} onLogout={onLogout} notifications={notifications}
          onPreferencesChange={() => refreshRequests(value => value + 1)} markAllRead={markAllRead} />
      </>;
      default: return <DashboardView openCalendar={(day, tournamentId) => setPage({ view: "event-calendar", day, tournamentId })} user={displayUser} avatarUrl={profile?.avatarDataUrl} setView={setView} />;
    }
  };

  return (
    <div className="role-theme-athlete flex h-screen bg-gray-50 overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-col shrink-0">
        <Sidebar view={currentView} setView={setView} pendingCount={pendingCount} hasMembership={Boolean(membership)} />
      </div>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative flex flex-col">
            <Sidebar view={currentView} setView={setView} pendingCount={pendingCount} hasMembership={Boolean(membership)} mobile onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between shrink-0">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Menu className="w-5 h-5" />
            </button>
            <MobileBrand role="Athlete" />
            <div className="hidden min-w-0 min-[480px]:block">
              <p className="truncate font-semibold text-zinc-900 text-sm sm:text-base">{displayUser.name}</p>
              <p className="truncate text-zinc-500 text-xs">Athlete{membership && " · " + membership.team}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <UserGuide audience="athlete" />
            <button aria-label={unreadNotificationCount ? `Notifications, ${unreadNotificationCount} unread` : "Notifications"} onClick={() => setView("account")} className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Bell className="w-5 h-5" />
              {unreadNotificationCount > 0 && (
                <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 h-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm">
                  {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                </span>
              )}
            </button>
            <RoleSwitcher user={displayUser} avatarUrl={profile?.avatarDataUrl} onLogout={onLogout} onRoleSwitch={onRoleSwitch}
              detail={membership ? "Athlete · " + membership.team : "Athlete"} onProfile={() => setView("profile")} />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <AthleteRequests.Provider value={requests}>{renderView()}</AthleteRequests.Provider>
          </div>
        </main>
      </div>
    </div>
  );
}
