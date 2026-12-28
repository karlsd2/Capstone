import { useState } from "react";
import { Paginated } from "./Paginated";
import { ChevronRight, FileText, Search, UserRound } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import { DesignationBadge } from "./CoachingStaff";
import { assignmentError, coachingStaff, findTeam, newTeam, withApprovedStaff, type Team } from "../lib/teams";
import type { AuthUser } from "./LoginPage";
import {
  addCoachActivity, readCoachApplications, updateCoachApplication, verifiedAccounts,
  isPendingCoach, reviewFiles, type CoachApplication, type CoachApplicationStatus,
} from "../lib/coachApplications";

const tones: Record<CoachApplicationStatus, string> = {
  "Pending Verification": "bg-amber-100 text-amber-800",
  "Under Review": "bg-blue-100 text-blue-800",
  "Requires Correction": "bg-orange-100 text-orange-800",
  Approved: "bg-green-100 text-green-800",
  Rejected: "bg-red-100 text-red-800",
};
const actions = {
  Approved: "Approve",
  Rejected: "Reject",
  "Requires Correction": "Request corrections",
  "Under Review": "Mark under review",
};
type Decision = keyof typeof actions;
const tabs = ["All", "Pending", "Verified", "Rejected"] as const;

function documentLink(name: string, file?: File) {
  if (!file) return <span className="text-xs text-gray-500">{name} (preview unavailable)</span>;
  function download() {
    if (!file) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return <button type="button" onClick={download} className="text-left text-sm font-medium text-blue-700 hover:underline">
    <FileText className="mr-1 inline size-4" />Download {name}
  </button>;
}

interface Props {
  actor: AuthUser;
  teams: Team[];
  applications: CoachApplication[];
  onChange: (next: CoachApplication[]) => void;
  onSaveTeam: (team: Team) => void;
  initialReview?: CoachApplication;
  onDismiss?: (message?: string) => void;
  onDecision?: (application: CoachApplication, decision: Decision, remarks: string) => Promise<{ application: CoachApplication; team?: Team; teamAction?: string }>;
}

function VerifiedCoachCard({ account, teams }: { account: typeof verifiedAccounts[number]; teams: Team[] }) {
  const clubs = teams.filter(team => coachingStaff(team).some(coach => coach.email === account.email));
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button aria-label={`View profile for ${account.name}`}
          className="flex w-full flex-wrap items-center gap-3 px-4 py-4 text-left hover:bg-slate-50 sm:px-5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg role-primary-soft role-primary-text">
            <UserRound aria-hidden="true" className="size-4" />
          </span>
          <span className="min-w-0 flex-1 basis-32 break-words">
            <span className="block font-semibold text-zinc-900">{account.name}</span>
            <span className="block text-sm text-zinc-600">{account.team}</span>
            <span className="mt-1 block text-xs text-zinc-500">{account.email}</span>
          </span>
          <DesignationBadge designation={account.designation} />
          <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-800">Verified</span>
          <ChevronRight aria-hidden="true" className="size-4 text-zinc-400" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto rounded-2xl bg-white text-gray-900 [overflow-wrap:anywhere]">
        <DialogTitle className="pr-6 text-xl">{account.name}</DialogTitle>
        <DialogDescription>Verified coach · {account.email}</DialogDescription>
        {clubs.length === 0 && <p>{account.team}</p>}
        <Paginated count={clubs.length}>{(start, end) => (<>
          {clubs.slice(start, end).map(team => (
            <section key={team.id} className="rounded-xl bg-gray-50 p-4 text-sm">
              <h3 className="mb-1 font-semibold">{team.name}</h3>
              <DesignationBadge designation={coachingStaff(team).find(coach => coach.email === account.email)!.designation} />
              <p className="mt-2 text-gray-600">{team.athletes} athletes · {team.tournaments} events</p>
              <p className="mt-1 text-gray-600">{team.wins} wins · {team.losses} losses</p>
            </section>
          ))}
        </>)}</Paginated>
      </DialogContent>
    </Dialog>
  );
}

export function CoachVerificationView({ actor: user, teams, applications, onChange, onSaveTeam, initialReview, onDismiss, onDecision }: Props) {
  const [filter, setFilter] = useState<typeof tabs[number]>("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("Newest");
  const [selected, setSelected] = useState<CoachApplication | null>(initialReview ?? null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const actor = user.name || user.email;
  const own = (app: CoachApplication) => app.email.trim().toLowerCase() === user.email.trim().toLowerCase();
  const matches = (...fields: string[]) => fields.some(field => field.toLowerCase().includes(search.trim().toLowerCase()));
  const visible = applications.filter(app => {
    const group = isPendingCoach(app) ? "Pending" : app.status === "Approved" ? "Verified" : "Rejected";
    return (filter === "All" || group === filter) && matches(app.fullName, app.email, app.teamName, app.designation, app.reference);
  });
  if (sort === "Oldest") visible.reverse();
  if (sort === "Applicant") visible.sort((a,b) => a.fullName.localeCompare(b.fullName));
  const staff = teams.flatMap(team => coachingStaff(team).map(coach => ({ ...coach, team: team.name })));
  const directory = [...new Map(staff.map(account => [account.email, account])).values()].filter(account =>
    !applications.some(app => app.email.trim().toLowerCase() === account.email)
  );
  const accounts = directory.filter(account =>
    (filter === "All" || filter === "Verified") && matches(account.name, account.email, account.team, account.designation)
  );
  const totals = {
    All: applications.length + directory.length,
    Pending: applications.filter(isPendingCoach).length,
    Verified: applications.filter(app => app.status === "Approved").length + directory.length,
    Rejected: applications.filter(app => app.status === "Rejected").length,
  };

  function review(app: CoachApplication, action: Decision | null = null) {
    if (own(app)) return;
    setSelected(app);
    setDecision(action);
    setRemarks("");
    setError("");
    setNotice("");
  }

  function closeReview(message = "") {
    setSelected(null);
    setNotice(message);
    onDismiss?.(message);
  }

  async function applyDecision() {
    if (!selected || !decision || own(selected) || !isPendingCoach(selected) || selected.status === "Requires Correction") return;
    if ((decision === "Rejected" || decision === "Requires Correction") && !remarks.trim()) {
      setError("Explain the rejection or the corrections the applicant needs to make.");
      return;
    }
    const latest = onDecision ? applications : readCoachApplications();
    const current = latest.find(item => item.id === selected.id);
    if (!current || current.updatedAt !== selected.updatedAt || current.status !== selected.status) {
      onChange(latest);
      closeReview("This application changed. Reopen it to review the latest information.");
      return;
    }
    if (onDecision) {
      try {
        const result = await onDecision(current, decision, remarks.trim());
        if (result.team) onSaveTeam(result.team);
        onChange(applications.map(item => item.id === result.application.id ? result.application : item));
        closeReview(result.application.fullName + " Â· " + result.application.status);
      } catch (error) {
        setError(error instanceof Error ? error.message : "Could not save the decision.");
      }
      return;
    }
    let teamAction = "";
    let createdTeam: Team | undefined;
    if (decision === "Approved") {
      const team = findTeam(withApprovedStaff(teams, latest), current.teamName);
      if (current.teamType === "new" && current.designation !== "Head Coach") {
        setError("A proposed new team must be approved with a Head Coach designation.");
        return;
      }
      if (current.teamType === "new" && team) {
        setError("A team with this name already exists. Select the existing team or request a correction instead of creating a duplicate.");
        return;
      }
      if (!team && (current.teamType === "existing" || current.designation === "Assistant Coach")) {
        setError("This team needs a Head Coach before an assistant can be approved. Register the team or request a correction.");
        return;
      }
      if (team) {
        const conflict = assignmentError(team, current.designation, current.email);
        if (conflict) { setError(conflict); return; }
        teamAction = `${current.fullName} assigned to existing team ${team.name} as ${current.designation}.`;
      } else {
        createdTeam = newTeam(teams, current.teamName.trim(), {
          name: current.fullName,
          email: current.email.trim().toLowerCase(),
        }, current.teamLocation.trim());
        teamAction = `Team ${createdTeam.name} created and ${current.fullName} assigned as Head Coach.`;
      }
    }
    const timestamp = new Date().toLocaleString("en-PH");
    const actionMap: Record<CoachApplicationStatus, string> = {
      "Pending Verification": "Application returned to pending verification",
      "Under Review": "Application reviewed",
      "Requires Correction": "Corrections requested",
      Approved: "Application approved",
      Rejected: "Application rejected",
    };
    const notificationMap: Record<CoachApplicationStatus, string> = {
      "Pending Verification": "Your application is pending verification.",
      "Under Review": "Your coach application is under review.",
      "Requires Correction":
        "Your application requires corrections. Review the official remarks and resubmit.",
      Approved: current.designation === "Assistant Coach"
        ? `Your Assistant Coach application was approved. You are now assigned to ${current.teamName}.`
        : current.teamType === "new"
          ? `Your Head Coach application was approved. ${current.teamName} was created and assigned to you.`
          : "Your Head Coach application was approved. Your Coach account is now active.",
      Rejected:
        "Your coach application was not approved. Review the official remarks for details.",
    };
    const updated: CoachApplication = {
      ...selected,
      status: decision,
      updatedAt: timestamp,
      administratorRemarks: remarks.trim(),
      notification: notificationMap[decision],
      history: [
        ...selected.history,
        {
          status: decision,
          date: timestamp,
          actor,
          remarks: remarks.trim() || undefined,
        },
        ...(teamAction ? [{
          status: "Approved" as const,
          date: timestamp,
          actor: "System",
          remarks: teamAction,
        }] : []),
      ],
    };
    try {
      updateCoachApplication(updated);
    } catch {
      setError("Could not save the decision. Check browser storage and try again.");
      return;
    }
    if (createdTeam) onSaveTeam(createdTeam);
    onChange(readCoachApplications());
    addCoachActivity(
      actor,
      actionMap[decision],
      updated.reference,
      decision === "Rejected" ? "Warning" : "Success",
    );
    if (decision === "Approved") {
      addCoachActivity("System", teamAction || "Coach account activated", updated.reference, "Success");
    }
    closeReview(updated.fullName + " · " + updated.status);
  }

  const files = selected && reviewFiles.get(selected.id);
  const button = "rounded-lg border px-3 py-2 text-sm font-medium";
  return (
    <>
    {!initialReview && <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">Coaches</h1>
        <p className="mt-1 text-sm text-zinc-600">Review coach applications and find verified coaches by team.</p>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <section className="rounded-xl border border-gray-200 bg-white p-3">
          <h2 className="px-2 pb-2 text-sm font-semibold text-zinc-900">Application status</h2>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-1" role="group" aria-label="Filter by coach status">
            {tabs.map(tab => (
              <button type="button" key={tab} aria-pressed={filter === tab}
                onClick={() => { setFilter(tab); setNotice(""); }}
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium ${
                  filter === tab ? "role-primary-soft role-primary-text" : "text-zinc-700 hover:bg-gray-50"
                }`}>
                {tab}<span className="tabular-nums">{totals[tab]}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 p-4 sm:px-5">
            <label className="min-w-0 flex-1 basis-56 text-sm font-medium text-zinc-700">Search coaches
              <span className="relative mt-1 block">
                <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                <input type="search" placeholder="Name, team, or reference" value={search}
                  onChange={e => { setSearch(e.target.value); setNotice(""); }}
                  className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm font-normal" />
              </span>
            </label>
            <label className="text-sm font-medium text-zinc-700">Sort applications
              <select value={sort} onChange={e => setSort(e.target.value)}
                className="mt-1 block rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal">
                <option>Newest</option><option>Oldest</option><option>Applicant</option>
              </select>
            </label>
          </div>
          {notice && <p role="status" className="border-b border-blue-100 bg-blue-50 px-5 py-3 text-sm text-blue-800">{notice}</p>}
          <Paginated count={visible.length + accounts.length} filters={[filter, search, sort]}>{(start, end) => (
            <ul className="divide-y divide-gray-100">
              {visible.slice(start, end).map(app => <li key={app.id}>
                {app.status === "Approved" && own(app) ? (
                  <VerifiedCoachCard teams={teams} account={{ name: app.fullName, email: app.email, team: app.teamName, designation: app.designation }} />
                ) : (
                  <article className="flex flex-wrap items-start gap-3 px-4 py-4 [overflow-wrap:anywhere] sm:px-5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      <UserRound aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1 basis-40">
                      <h3 className="font-semibold text-zinc-900">{app.fullName}</h3>
                      <p className="text-sm text-zinc-600">{app.teamName}</p>
                      <p className="mt-1 text-xs text-zinc-600">{app.email} / {app.contact}</p>
                      <p className="mt-0.5 text-xs text-zinc-500">{app.reference} / Submitted {app.submittedAt}</p>
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
                      <DesignationBadge designation={app.designation} />
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tones[app.status]}`}>
                        {app.status === "Approved" ? "Verified" : app.status}
                      </span>
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-2 sm:justify-end">
                      {own(app) ? (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Another Official must review your application.</p>
                      ) : <>
                        {isPendingCoach(app) && app.status !== "Requires Correction" && <>
                          <button type="button" onClick={() => review(app, "Approved")} className={`${button} border-emerald-200 text-emerald-800 hover:bg-emerald-50`}>Approve</button>
                          <button type="button" onClick={() => review(app, "Rejected")} className={`${button} border-red-200 text-red-800 hover:bg-red-50`}>Reject</button>
                        </>}
                        <button type="button" onClick={() => review(app)} aria-haspopup="dialog"
                          className="inline-flex items-center gap-1 rounded-lg role-primary-bg px-3 py-2 text-sm font-semibold text-white">
                          {app.status === "Approved" ? "View profile" : "View application"}
                          <ChevronRight aria-hidden="true" className="size-4" />
                        </button>
                      </>}
                    </div>
                  </article>
                )}
              </li>)}
              {accounts.slice(Math.max(0, start - visible.length), Math.max(0, end - visible.length)).map(account => (
                <li key={account.email}><VerifiedCoachCard account={account} teams={teams} /></li>
              ))}
            </ul>
          )}</Paginated>
          {!visible.length && !accounts.length && (
            <div className="p-8 text-center text-sm text-zinc-600">
              No coaches match your filters.
              <button onClick={() => { setSearch(""); setFilter("All"); }} className="ml-2 font-semibold role-primary-text">Clear filters</button>
            </div>
          )}
        </section>
      </div>
    </div>}
      {selected && !own(selected) && (
        <Dialog open onOpenChange={open => { if (!open) closeReview(); }}>
          <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto rounded-2xl bg-white text-sm text-gray-900 [overflow-wrap:anywhere] sm:max-w-2xl">
            <DialogTitle className="pr-6 text-xl">{selected.fullName}</DialogTitle>
            <DialogDescription>{selected.reference} · {selected.status}</DialogDescription>
            <div className="grid gap-4 rounded-xl bg-gray-50 p-4 sm:grid-cols-2">
              <section className="space-y-1">
                <h3 className="font-semibold">Personal information</h3>
                <p>{selected.email}</p><p>{selected.contact}</p><p>{selected.address}</p>
              </section>
              <section className="space-y-1">
                <h3 className="font-semibold">Team affiliation</h3>
                <p>{selected.teamName} · {selected.teamType === "new" ? "Proposed team" : "Existing team"}</p>
                <p>{selected.teamLocation}</p>
                <p className="flex flex-wrap items-center gap-2 py-1">Requested designation <DesignationBadge designation={selected.designation} /></p>
                {documentLink(selected.affiliationDocument.name, files?.affiliationDocument)}
              </section>
              <section className="space-y-1 sm:col-span-2">
                <h3 className="font-semibold">Coaching credentials</h3>
                <p>{selected.licenseNumber} · {selected.issuingOrganization}</p>
                {selected.expirationDate && <p>Expires {selected.expirationDate}</p>}
                <p>{selected.experience}</p>
                {documentLink(selected.certificate.name, files?.certificate)}
              </section>
            </div>
            <section>
              <h3 className="font-semibold">Verification history</h3>
              <Paginated count={selected.history.length}>{(start, end) => (<>
                {selected.history.slice(start, end).map((entry, index) => (
                  <div key={index} className="mt-2 text-xs text-gray-600">
                    <p>{entry.status} · {entry.actor} · {entry.date}</p>
                    {entry.remarks && <p className="mt-1 text-sm">{entry.remarks}</p>}
                  </div>
                ))}
              </>)}</Paginated>
            </section>
            {decision === "Approved" && (
              <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                <h3 className="font-semibold">Approval confirmation</h3>
                <p className="mt-1">
                  {selected.teamType === "new" && selected.designation === "Head Coach" && !findTeam(teams, selected.teamName)
                    ? `This approval will create ${selected.teamName} at ${selected.teamLocation} and assign ${selected.fullName} as its Head Coach.`
                    : `This approval will assign ${selected.fullName} as ${selected.designation} to the existing ${selected.teamName} team. No duplicate team will be created.`}
                </p>
              </section>
            )}
            {isPendingCoach(selected) && selected.status !== "Requires Correction" && (
              <>
                <label className="font-semibold">Reviewer remarks
                  <textarea value={remarks} rows={2} onChange={e => { setRemarks(e.target.value); setError(""); }}
                    placeholder="Required for rejection or corrections" className="mt-2 w-full rounded-lg border border-gray-300 p-3 font-normal" />
                </label>
                {error && <p role="alert" className="text-red-700">{error}</p>}
                <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                  {decision ? (
                    <>
                      <button className={button} onClick={() => { setDecision(null); setError(""); }}>Back</button>
                      <button className={`${button} text-white ${decision === "Rejected" ? "bg-red-600" : "bg-green-700"}`}
                        onClick={applyDecision}>{decision === "Approved" ? "Confirm approval" : decision === "Rejected" ? "Confirm rejection" : actions[decision]}</button>
                    </>
                  ) : (Object.keys(actions) as Decision[]).filter(action => action !== selected.status).map(action => (
                    <button key={action} onClick={() => setDecision(action)}
                      className={`${button} ${action === "Approved" ? "bg-green-700 text-white" : action === "Rejected" ? "text-red-700" : ""}`}>
                      {actions[action]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

