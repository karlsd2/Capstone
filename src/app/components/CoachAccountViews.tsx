import { useState } from "react";
import { Paginated } from "./Paginated";
import { Bell, ChevronRight } from "lucide-react";
import type { CoachApplication } from "../lib/coachApplications";
import type { CoachNotification } from "../lib/coachNotifications";
import { teamCoach, type Team } from "../lib/teams";
import { coachCompetitionHeading } from "./CoachCompetitionPages";
import { DesignationBadge } from "./CoachingStaff";
import { CoachAvatar } from "./CoachAvatar";
import type { AuthUser } from "./LoginPage";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6";
const linkStyle = "inline-flex items-center gap-1 text-sm font-semibold role-primary-text hover:underline";

export function CoachProfile({ user, application, teams, avatarUrl, onTeam }: {
  user: AuthUser; application?: CoachApplication; teams: Team[]; avatarUrl?: string; onTeam: (team: Team) => void;
}) {
  const email = user.email.trim().toLowerCase();
  const name = application?.fullName || teams.map(team => teamCoach(team, email)).find(Boolean)?.name || user.name;
  const status = application?.status ?? (teams.length ? "Verified" : "Verification unavailable");
  const verificationFields = application ? [
    ["Application reference", application.reference],
    ["License number", application.licenseNumber],
    ["Issuing organization", application.issuingOrganization],
    ["License expiration", application.expirationDate],
  ] : [];
  return <div className="mx-auto max-w-6xl space-y-5">
    <header className={coachCompetitionHeading}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Coach Profile</h1>
      <p className="mt-1 text-sm text-slate-600">Account identity, official verification, and team assignments.</p>
    </header>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className={panel}>
        <div className="flex items-center gap-4">
          <CoachAvatar name={name || user.email} src={avatarUrl} size="md" />
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-950 [overflow-wrap:anywhere]">{name || user.email}</h2>
            <p className="mt-1 text-sm text-slate-600 [overflow-wrap:anywhere]">{user.email}</p>
          </div>
        </div>
        <p className="mt-3 inline-block rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800">{status}</p>
        {application && <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          {verificationFields.map(([label, value]) => <div key={label}>
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">{value || "Not recorded"}</dd>
          </div>)}
        </dl>}
        {application?.notification && <p className="mt-4 text-sm text-slate-700">{application.notification}</p>}
        {application?.administratorRemarks && <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          <strong>Official’s note</strong><span className="mt-1 block">{application.administratorRemarks}</span>
        </p>}
      </section>
      <section className={panel}>
        <h2 className="font-semibold text-slate-950">Team assignments</h2>
        {teams.length ? <Paginated count={teams.length}>{(start, end) => (
          <ul className="mt-2 divide-y divide-slate-100">
            {teams.slice(start, end).map(team => {
              const designation = teamCoach(team, email)?.designation;
              return <li key={team.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold text-slate-950">{team.name}</p>
                  {team.location && <p className="mt-0.5 text-sm text-slate-600">{team.location}</p>}
                  {designation && <div className="mt-2"><DesignationBadge designation={designation} /></div>}
                </div>
                <button type="button" className={linkStyle} onClick={() => onTeam(team)}>Open My Team <ChevronRight aria-hidden="true" className="size-4" /></button>
              </li>;
            })}
          </ul>
        )}</Paginated> : <p className="mt-3 text-sm text-slate-600">You have no verified team assignments.</p>}
      </section>
    </div>
  </div>;
}

export function CoachNotifications({ items, readIds, team, onRead, onOpen }: {
  items: CoachNotification[]; readIds: ReadonlySet<string>; team?: string;
  onRead: (ids: string[]) => boolean; onOpen: (item: CoachNotification) => void;
}) {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState(false);
  const unread = items.filter(item => !readIds.has(item.id));
  const visible = unreadOnly ? unread : items;
  return <div className="mx-auto max-w-6xl space-y-5">
    <header className={coachCompetitionHeading}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Notifications</h1>
      <p className="mt-1 text-sm text-slate-600">{team ? "Account updates and activity for " + team + "." : "Updates about your coach account."}</p>
    </header>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-6">
        <div role="group" aria-label="Filter notifications" className="flex gap-1 rounded-lg bg-slate-100 p-1">
          {([false, true] as const).map(value => <button type="button" key={String(value)} aria-pressed={unreadOnly === value}
            onClick={() => setUnreadOnly(value)}
            className={"rounded-md px-3 py-1.5 text-sm font-semibold " + (unreadOnly === value ? "bg-white text-emerald-800 shadow-sm" : "text-slate-600")}>
            {value ? "Unread (" + unread.length + ")" : "All"}
          </button>)}
        </div>
        <button type="button" disabled={!unread.length} className={linkStyle + " disabled:opacity-50"}
          onClick={() => setError(!onRead(unread.map(item => item.id)))}>Mark all as read</button>
      </div>
      {error && <p role="alert" className="px-6 py-3 text-sm text-red-700">Could not save your read status in this browser.</p>}
      {!visible.length ? <div className="px-6 py-10 text-center text-sm text-slate-600">
        <Bell aria-hidden="true" className="mx-auto mb-2 size-5" />
        {unreadOnly ? "You’re caught up." : "No notifications yet."}
      </div> : <Paginated count={visible.length} filters={[unreadOnly, team]}>{(start, end) => (
        <ul className="divide-y divide-slate-100">
          {visible.slice(start, end).map(item => {
            const unread = !readIds.has(item.id);
            return <li key={item.id} className={unread ? "bg-emerald-50/50" : undefined}>
              <button type="button" className="flex w-full items-center gap-3 px-4 py-4 text-left hover:bg-slate-50 sm:px-6"
                onClick={() => {
                  if (unread) onRead([item.id]);
                  onOpen(item);
                }}>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block font-semibold text-slate-950">{item.title}
                    {unread && <span className="ml-2 text-xs font-semibold text-emerald-800">Unread</span>}
                  </span>
                  <span className="mt-1 block text-sm text-slate-600">{item.detail}</span>
                  {item.date && <span className="mt-1 block text-xs text-slate-500">{/^d{4}-d{2}-d{2}T/.test(item.date) ? new Date(item.date).toLocaleDateString("en-PH", { dateStyle: "medium" }) : item.date}</span>}
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-slate-500" />
              </button>
            </li>;
          })}
        </ul>
      )}</Paginated>}
    </section>
  </div>;
}
