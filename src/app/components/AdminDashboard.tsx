import { useEffect, useState } from "react"
import { CoachVerificationView } from "./CoachVerificationView"
import { Paginated } from "./Paginated";
import { ArrowRight, ClipboardCheck, History, LayoutDashboard, Menu, ShieldCheck, Users } from "lucide-react"
import { demoPassword, labels, listAccounts, readChanges, saveAccess, type Account, type AuthUser, type StaffRole, type UserRole } from "../lib/mockAuth"
import { readCoachActivities, type CoachApplication } from "../lib/coachApplications"
import type { Team } from "../lib/teams"
import { RoleSwitcher } from "./RoleSwitcher"
import { Brand, MobileBrand } from "./Brand"
import { UserGuide } from "./UserGuide"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./ui/sheet"
import { listActivityLogsApi, type ApiActivityLog } from "../lib/apiNotifications"

const pages = {
  Dashboard: LayoutDashboard,
  Accounts: Users,
  "Role permissions": ShieldCheck,
  "Coach verification": ClipboardCheck,
  "Activity log": History,
}
type Page = keyof typeof pages
type Props = {
  teams: Team[]
  applications: CoachApplication[]
  setApplications: (applications: CoachApplication[]) => void
  onSaveTeam: (team: Team) => void
  user: AuthUser
  onLogout: () => void
  onRoleSwitch: (role: UserRole) => void
  apiEnabled?: boolean
}

const field = "min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:ring-2 focus:ring-purple-500"
const primary = "rounded-xl bg-purple-700 px-4 py-3 font-semibold text-white hover:bg-purple-800 disabled:opacity-50"
const link = "rounded-lg px-3 py-2 font-semibold text-purple-800 hover:bg-purple-50"
const panel = "rounded-2xl border border-zinc-200 bg-white"
const row = "flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5"
const muted = "text-sm text-zinc-600"
const scopes = [
  ["System Administrator", "Verify coaches, provision staff, assign staff access, suspend or restore accounts and review activity."],
  ["Tournament Official", "Verify coaches and manage tournament registration, draws, schedules, results, promotions and reports."],
  ["Head Coach", "Manage the team roster, membership requests, competition entries and promotion applications."],
  ["Assistant Coach", "Support the assigned team and review its roster, schedules and performance within coach permissions."],
  ["Athlete", "Register a personal account, request team membership and follow individual results and belt progress."],
  ["Guest", "Browse published information without an account."],
]
function status(account: Account) {
  return account.suspended ? "Suspended" : account.blocked ? "No access" : account.roles.length ? "Active" : "Application only"
}
function roles(account: Account) {
  return account.roles.map(role => role === "coach" ? account.coachLabel : labels[role]).join(" / ") ||
    (account.application ? "Coach application · " + account.application.status : "No assigned roles")
}
function Badge({ value }: { value: string }) {
  const tone = ["Suspended", "No access", "Rejected"].includes(value) ? "bg-red-50 text-red-800"
    : ["Active", "Approved"].includes(value) ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"
  return <span className={"rounded-full px-3 py-1 text-xs font-semibold " + tone}>{value}</span>
}

function AccessDialog({ account, actor, teams, close }: {
  account?: Account; actor: string; teams: Team[]; close: (message?: string) => void
}) {
  const [staffRoles, setRoles] = useState<StaffRole[]>(account?.staffRoles ?? [])
  const [suspended, setSuspended] = useState(account?.suspended ?? false)
  const [error, setError] = useState("")
  const retainsRole = account?.roles.some(role => role === "athlete" || role === "coach")
  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl bg-white text-sm text-zinc-900">
      <DialogTitle>{account ? "Manage access" : "Create staff account"}</DialogTitle>
      <DialogDescription className={muted}>Changes apply to this browser preview and appear in the activity log.</DialogDescription>
      <form className="grid gap-4" onSubmit={event => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        try {
          const result = saveAccess(actor, {
            email: account?.email ?? String(form.get("email")), name: account?.name ?? String(form.get("name")).trim(),
            suspended, staffRoles,
          }, String(form.get("reason")), teams, account)
          close(result.email + " · " + result.action)
        } catch (e) { setError(e instanceof Error ? e.message : "Unable to save changes.") }
      }}>
        {account ? <div className="break-words rounded-xl bg-zinc-50 p-3">
          <strong>{account.name}</strong><p>{account.email}</p><p className={muted}>{roles(account)}</p>
        </div> : <>
          <label>Full name<input name="name" required maxLength={100} className={field} /></label>
          <label>Email address<input type="email" name="email" required className={field} /></label>
          <p className={muted}>Use a fictional address. The demo password is <strong>{demoPassword}</strong>. No email will be sent.</p>
        </>}
        <fieldset className="space-y-2">
          <legend className="font-semibold">Staff workspaces</legend>
          {(["official", "admin"] as const).map(role => <label key={role} className="flex items-center gap-3 rounded-xl border border-zinc-200 p-3">
            <input type="checkbox" className="size-4 accent-purple-700" checked={staffRoles.includes(role)}
              onChange={e => setRoles(e.target.checked ? [...staffRoles, role] : staffRoles.filter(item => item !== role))} />
            {labels[role]}
          </label>)}
          <p className={muted}>Athlete registration and coach verification are managed separately.</p>
        </fieldset>
        {staffRoles.includes("admin") && !account?.staffRoles.includes("admin") &&
          <p className="text-amber-900">This grants control over other accounts, including administrator access.</p>}
        {account && <label className="flex items-center gap-3 font-semibold">
          <input type="checkbox" className="size-4 accent-red-700" checked={suspended} onChange={e => setSuspended(e.target.checked)} />
          Suspend sign-in across all roles
        </label>}
        {account && !suspended && !staffRoles.length && !retainsRole &&
          <p className="text-amber-900">{account.application ? "Only the application status page will be available." : "This account will lose sign-in access."}</p>}
        <label>Reason for change<input required maxLength={180} name="reason" className={field} /></label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className={link} onClick={() => close()}>Cancel</button>
          <button className={primary} disabled={!account && !staffRoles.length}>{!account ? "Create account" :
            suspended !== account.suspended ? suspended ? "Suspend account" : "Restore access" : "Save access"}</button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}

export function AdminDashboard({ teams, applications, setApplications, onSaveTeam, user, onLogout, onRoleSwitch, apiEnabled = false }: Props) {
  const [review, setReview] = useState<CoachApplication>()
  const [page, setPage] = useState<Page>("Dashboard")
  const [open, setOpen] = useState(false)
  const [editing, edit] = useState<Account | "new">()
  const [query, search] = useState("")
  const [filter, setFilter] = useState("")
  const [role, setRole] = useState("")
  const [notice, notify] = useState("")
  const [remoteActivity, setRemoteActivity] = useState<ApiActivityLog[]>([])
  useEffect(() => {
    if (!apiEnabled) return
    listActivityLogsApi({ limit: 200 }).then(setRemoteActivity).catch(() => setRemoteActivity([]))
  }, [apiEnabled, page])
  const changes = readChanges()
  const accounts = listAccounts(teams, applications, changes)
  const waiting = (app: CoachApplication) => ["Pending Verification", "Under Review"].includes(app.status)
  const matches = (values: string[]) => values.join(" ").toLowerCase().includes(query.trim().toLowerCase())
  const people = accounts.filter(a => (!filter || status(a) === filter) && (!role || a.roles.some(r => r === role)) &&
    matches([a.name, a.email, roles(a)]))
  const requests = applications.filter(app => (!filter || (filter === "Awaiting review" ? waiting(app) : app.status === filter)) &&
    matches([app.fullName, app.email, app.reference, app.teamName]))
  const localActivity = (filter === "Coach verification" ? readCoachActivities().map(item => ({
    ...item, reason: item.status,
  })) : changes.map(item => ({
    ...item, timestamp: new Date(item.timestamp).toLocaleString("en-PH"), target: item.email,
  }))).filter(item => matches([item.action, item.target, item.actor, item.reason]))
  const activity = (remoteActivity.length ? remoteActivity.filter(item => filter === "Coach verification" ? item.category === "coach_verification" : item.category !== "coach_verification").map(item => ({
    action: item.action,
    target: item.targetLabel ?? item.targetType ?? "System",
    actor: item.actorName,
    reason: item.details ?? item.category,
    timestamp: new Date(item.createdAt).toLocaleString("en-PH"),
  })) : localActivity).filter(item => matches([item.action, item.target, item.actor, item.reason]))
  const metrics: [string, number, Page, string][] = [
    ["All accounts", accounts.length, "Accounts", ""],
    ["Active accounts", accounts.filter(a => status(a) === "Active").length, "Accounts", "Active"],
    ["Suspended", accounts.filter(a => a.suspended).length, "Accounts", "Suspended"],
    ["Awaiting review", applications.filter(waiting).length, "Coach verification", "Awaiting review"],
  ]
  function navigate(next: Page, value = "") {
    setPage(next)
    setOpen(false)
    search("")
    setFilter(value)
    setRole("")
    notify("")
  }
  const navigation = <>
    <div className="flex items-center gap-3 p-5">
      <Brand inverse subtitle="System Administration" />
    </div>
    <nav aria-label="Administration" className="flex-1 space-y-1 overflow-auto p-3">
      {(Object.keys(pages) as Page[]).map(key => {
        const Icon = pages[key]
        return <button key={key} aria-current={key === page ? "page" : undefined} onClick={() => navigate(key)}
          className={"flex w-full items-center gap-3 rounded-xl p-3 font-medium " + (key === page ? "bg-purple-700" : "text-zinc-300 hover:bg-zinc-800")}>
          <Icon className="size-4" />{key}
        </button>
      })}
    </nav>
    <div className="border-t border-zinc-800 p-5"><p className="truncate">{user.name}</p><p className="truncate text-xs text-zinc-300">{user.email}</p></div>
  </>
  function controls(title: string, choices: string[], all: string) {
    return <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <input type="search" value={query} onChange={e => search(e.target.value)} aria-label={title} placeholder={title} className={field + " sm:w-auto sm:flex-1"} />
      {page === "Accounts" && <select aria-label="Role" value={role} onChange={e => setRole(e.target.value)} className={field + " sm:w-auto"}>
        <option value="">All roles</option>
        {Object.entries(labels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>}
      <select aria-label={all} value={filter} onChange={e => setFilter(e.target.value)} className={field + " sm:w-auto"}>
        <option value="">{all}</option>{choices.map(choice => <option key={choice}>{choice}</option>)}
      </select>
    </div>
  }
  const overview = page === "Dashboard"
  return <div className="admin-dashboard flex h-dvh overflow-hidden bg-zinc-50 text-sm text-zinc-900">
    <aside className="hidden w-72 flex-col bg-zinc-950 text-white lg:flex">{navigation}</aside>
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-zinc-200 bg-white px-4 sm:px-6">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger aria-label="Open navigation" className="p-2 lg:hidden"><Menu className="size-5" /></SheetTrigger>
          <SheetContent side="left" aria-describedby={undefined} className="w-72 bg-zinc-950 text-white">
            <SheetTitle className="sr-only">Administration</SheetTitle>{navigation}
          </SheetContent>
        </Sheet>
        <MobileBrand role="Admin" />
        <strong className="mr-auto truncate"><span className="hidden min-[480px]:inline">System Administration</span></strong>
        <UserGuide audience="admin" />
        <RoleSwitcher user={user} onLogout={onLogout} onRoleSwitch={onRoleSwitch} />
      </header>
      <main key={page} className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-5 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h1 className="text-2xl font-bold tracking-tight">{page}</h1>
              <p className={muted}>Preview data · Changes stay in this browser.</p></div>
            {page === "Accounts" && <button onClick={() => edit("new")} className={primary}>Create staff account</button>}
          </div>
          {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
          {overview && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map(([title, count, target, value]) => <button key={title} onClick={() => navigate(target, value)}
              className={panel + " p-5 text-left hover:border-purple-400"}>
              <span className="flex items-center justify-between gap-2 font-medium">{title}<ArrowRight className="size-4 text-purple-700" /></span>
              <strong className="mt-3 block text-3xl">{count}</strong>
            </button>)}
          </div>}
          {page === "Accounts" && <>
            {controls("Search name, email or team", ["Active", "Application only", "Suspended", "No access"], "All statuses")}
            <Paginated count={people.length} filters={[query, filter, role, page]}>{(start, end) => (
              <section className={panel + " divide-y divide-zinc-100"}>
                <h2 className="px-5 py-4 font-semibold">Accounts ({people.length})</h2>
                {!people.length && <p className="p-5">No matching accounts.</p>}
                {people.slice(start, end).map(a => <div key={a.email} className={row}>
                  <div className="min-w-0 flex-auto sm:flex-1"><strong>{a.name}</strong><p className={muted}>{a.email}</p>
                    <p className="mt-1 text-purple-800">{roles(a)}</p></div>
                  <Badge value={status(a)} />
                  {a.email === user.email ? <span className="p-2 text-zinc-600">You</span> :
                    <button className={link} aria-label={"Manage " + a.email} onClick={() => edit(a)}>Manage</button>}
                </div>)}
              </section>
            )}</Paginated>
          </>}
          {page === "Role permissions" && <>
            <div className={panel + " p-5"}>
              <h2 className="font-semibold">Assign staff access</h2>
              <p className={muted}>Open an account and select Manage to grant or remove staff roles. Each workspace keeps its own permissions. Coach designations follow approved team assignments.</p>
              <button className={link} onClick={() => navigate("Accounts")}>Manage accounts →</button>
            </div>
            <dl className={panel + " divide-y divide-zinc-100"}>
              {scopes.map(([name, description]) => <div key={name} className="grid gap-2 p-5 sm:grid-cols-[12rem_1fr]">
                <dt className="font-semibold">{name}</dt><dd className={muted}>{description}</dd>
              </div>)}
            </dl>
          </>}
          {page === "Coach verification" && <>
            <p className="rounded-xl bg-purple-50 p-4 text-purple-950">Review credentials and team assignments. Suspending access does not change verification.</p>
            {review && <CoachVerificationView actor={user} teams={teams} applications={applications}
              onChange={setApplications} onSaveTeam={onSaveTeam} initialReview={review}
              onDismiss={message => { setReview(undefined); notify(message ?? "") }} />}
            {controls("Search applicant, team or reference", ["Awaiting review", "Pending Verification", "Under Review", "Requires Correction", "Approved", "Rejected"], "All statuses")}
            <Paginated count={requests.length} filters={[query, filter, page]}>{(start, end) => (
              <section className={panel + " divide-y divide-zinc-100"}>
                {!requests.length && <p className="p-5">No matching applications.</p>}
                {requests.slice(start, end).map(app => <div key={app.id} className={row}>
                  <div><strong>{app.fullName}</strong><p>{app.designation} · {app.teamName}</p>
                    <p className={muted}>{app.reference} · Updated {app.updatedAt}</p></div>
                  <Badge value={app.status} />
                  {app.email.trim().toLowerCase() !== user.email.trim().toLowerCase() &&
                    <button className={link} onClick={() => setReview(app)}>View application</button>}
                  <button className={link} onClick={() => { navigate("Accounts"); search(app.email) }}>View account</button>
                </div>)}
              </section>
            )}</Paginated>
          </>}
          {(overview || page === "Activity log") && <>
            {overview ? <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Recent account changes</h2>
              <button className={link} onClick={() => navigate("Activity log")}>View log →</button>
            </div> : controls("Search actor, action or account", ["Coach verification"], "Account changes")}
            <Paginated count={(overview ? activity.slice(0, 5) : activity).length} filters={[query, filter, page]}>{(start, end) => (
              <ol className={panel + " divide-y divide-zinc-100"}>
                {!activity.length && <li className="p-5 text-zinc-600">{query ? "No matching activity." : "No activity recorded in this category yet."}</li>}
                {(overview ? activity.slice(0, 5) : activity).slice(start, end).map((item, i) => <li key={i} className="space-y-1 p-5">
                  <strong>{item.action}</strong><p>{item.target} · {item.reason}</p>
                  <p className={muted}>{item.actor} · {item.timestamp}</p>
                </li>)}
              </ol>
            )}</Paginated>
          </>}
        </div>
      </main>
    </div>
    {editing && <AccessDialog account={editing === "new" ? undefined : editing} actor={user.email} teams={teams}
      close={message => {
        edit(undefined)
        if (message) { navigate("Accounts"); notify(message) }
      }} />}
  </div>
}
