import { readTournaments, TournamentCatalog, tournamentsStorageKey } from "./lib/tournamentCatalog"
import { addCoachActivity, readCoachApplications } from "./lib/coachApplications"
import { findTeam, mockTeams, withApprovedStaff, type Team } from "./lib/teams"
import { useEffect, useRef, useState } from "react"
import { LoginPage, WorkspacePicker } from "./components/LoginPage"
import { OfficialDashboard } from "./components/OfficialDashboard"
import { CoachDashboard } from "./components/CoachDashboard"
import { GuestView } from "./components/GuestView"
import { AthleteAuth } from "./components/AthleteAuth"
import { AthleteDashboard } from "./components/AthleteDashboard"
import { AdminDashboard } from "./components/AdminDashboard"
import { CoachApplicationPortal } from "./components/CoachApplicationPortal"
import { Brand } from "./components/Brand"
import { accessKey, resolveAccount, type UserRole } from "./lib/mockAuth"
import { tournamentStatus } from "./lib/tournamentTiming"
import { participation, readTournamentRegistrations } from "./lib/registrations"
import { publishedTeamRecords } from "./lib/rosters"
import { athleteProfilePrefix } from "./lib/athleteProfiles"

type ViewMode = UserRole | "login" | "guest" | "athlete-register" | "coach-apply" | "coach-status" | "workspaces"
const sessionKey = "tkd-preview-session-v2"

function restoreSession(): { email: string; role?: UserRole } {
  try {
    const data = JSON.parse(sessionStorage.getItem(sessionKey) ?? "null")
    if (typeof data?.email === "string") return { email: data.email, role: data.role }
  } catch { /* Start signed out when storage is unavailable. */ }
  return { email: "" }
}

export default function App() {
  const [catalog, setTournaments] = useState(readTournaments)
  const savedCatalog = useRef(catalog)
  const registrations = readTournamentRegistrations()
  const [, tick] = useState(0)
  const now = Date.now()
  const tournaments = catalog.map(item => ({ ...participation(item, registrations), status: tournamentStatus(item, now) }))
  useEffect(() => {
    let timer: number
    function refresh() {
      window.clearTimeout(timer)
      tick(value => value + 1)
      timer = window.setTimeout(refresh, 60000 - Date.now() % 60000)
    }
    function sync(event: StorageEvent) {
      if (event.key !== tournamentsStorageKey && event.key !== null) {
        // Guest publications and roster totals are derived during render.
        refresh()
        return
      }
      savedCatalog.current = readTournaments()
      setTournaments(savedCatalog.current)
    }
    timer = window.setTimeout(refresh, 60000 - Date.now() % 60000)
    window.addEventListener("storage", sync)
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("storage", sync)
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [])
  useEffect(() => {
    try {
      // Startup migration owns the initial write. Never persist a fallback over unreadable data.
      if (savedCatalog.current === catalog) return
      localStorage.setItem(tournamentsStorageKey, JSON.stringify(catalog))
      savedCatalog.current = catalog
    } catch {
      // Keep tournament edits available for the current session.
    }
  }, [catalog])

  const [applications, setApplications] = useState(readCoachApplications)
  function loadTeams(): Team[] {
    try {
      const stored = localStorage.getItem("tkd-region-v-teams")
      return stored ? JSON.parse(stored, (key, value) => key === "createdAt" ? new Date(value) : value) : mockTeams
    } catch {
      return mockTeams
    }
  }
  const [savedTeams, setSavedTeams] = useState(loadTeams)
  useEffect(() => {
    function refreshAssignments(event: StorageEvent) {
      if (event.key === "tkd-region-v-teams" || event.key === null) setSavedTeams(loadTeams())
      if (event.key === "tkd-region-v-coach-applications" || event.key === accessKey ||
          event.key?.startsWith(athleteProfilePrefix) || event.key === null) setApplications(readCoachApplications())
    }
    window.addEventListener("storage", refreshAssignments)
    return () => window.removeEventListener("storage", refreshAssignments)
  }, [])
  const teams = publishedTeamRecords(withApprovedStaff(savedTeams, applications))
  const saveTeam = (team: Team) => {
    const duplicateName = findTeam(teams.filter(item => item.id !== team.id), team.name)
    if (duplicateName) return
    const updated = teams.some(item => item.id === team.id)
      ? teams.map(item => item.id === team.id ? team : item)
      : [team, ...teams]
    setSavedTeams(updated)
    try {
      localStorage.setItem("tkd-region-v-teams", JSON.stringify(updated))
    } catch {
      // Team edits remain available in this session.
    }
  }
  const [session, setSession] = useState(restoreSession)
  const [publicPage, setPublicPage] = useState<Exclude<ViewMode, UserRole | "workspaces">>("guest")
  const identity = session.email ? resolveAccount(session.email, savedTeams, applications) : undefined
  const account = identity?.blocked ? undefined : identity
  useEffect(() => {
    if (session.email && !account) handleLogout()
  }, [session.email, account?.email])
  const role = account?.roles.length === 1 ? account.roles[0]
    : session.role && account?.roles.includes(session.role) ? session.role : undefined
  const user = account && role ? { name: account.name, email: account.email, roles: account.roles, role } : null
  const viewMode = account ? role ?? (account.roles.length ? "workspaces" : "coach-status") : publicPage

  useEffect(() => {
    try {
      if (account) sessionStorage.setItem(sessionKey, JSON.stringify({ email: account.email, role }))
      else sessionStorage.removeItem(sessionKey)
    } catch { /* The current tab can continue in memory. */ }
  }, [account?.email, role])

  function handleLogin(email: string) {
    const current = readCoachApplications()
    setApplications(current)
    setPublicPage("login")
    setSession({ email })
  }

  function handleLogout() {
    setSession({ email: "" })
    setPublicPage("login")
  }

  function handleRoleSwitch(next: UserRole) {
    if (!account?.roles.includes(next)) return
    setSession({ email: account.email, role: next })
  }

  useEffect(() => {
    const app = account?.application
    if (role === "coach" && app?.status === "Approved") {
      addCoachActivity(app.fullName, "Approved coach signed in", app.reference, "Success")
    }
  }, [role, account?.application?.id])

  return (
    <TournamentCatalog.Provider value={{ tournaments, setTournaments }}>
      <div className="size-full">
        {viewMode === "login" && (
          <LoginPage teams={savedTeams} onLogin={handleLogin} navigate={setPublicPage} />
        )}
        {viewMode === "workspaces" && account && (
          <WorkspacePicker account={account} choose={handleRoleSwitch} logout={handleLogout} />
        )}
        {(viewMode === "coach-apply" || viewMode === "coach-status") && (
          <>
            <header className="border-b border-slate-200 bg-white">
              <div className="mx-auto flex max-w-5xl px-4 py-3 sm:px-6 lg:px-8"><Brand /></div>
            </header>
            <CoachApplicationPortal existingTeams={teams} initialMode={viewMode === "coach-apply" ? "apply" : "status"}
              initialApplication={account?.application} onLogin={handleLogout}
              onBack={() => { setSession({ email: "" }); setPublicPage("guest") }} />
          </>
        )}
        {viewMode === "official" && user && (
          <OfficialDashboard
            teams={teams}
            onSaveTeam={saveTeam}
            applications={applications}
            setApplications={setApplications}
            user={user}
            onLogout={handleLogout}
            onRoleSwitch={handleRoleSwitch}
          />
        )}
        {viewMode === "admin" && user?.role === "admin" && (
          <AdminDashboard teams={teams} applications={applications} setApplications={setApplications}
            onSaveTeam={saveTeam} user={user} onLogout={handleLogout} onRoleSwitch={handleRoleSwitch} />
        )}
        {viewMode === "coach" && user && (
          <CoachDashboard
            teams={teams}
            onSaveTeam={saveTeam}
            user={user}
            onLogout={handleLogout}
            onRoleSwitch={handleRoleSwitch}
          />
        )}
        {viewMode === "guest" && (
          <GuestView
            teams={teams}
            onLogin={handleLogout}
            onAthleteRegister={() => setPublicPage("athlete-register")}
          />
        )}
        {viewMode === "athlete-register" && (
          <AthleteAuth
            teams={teams}
            onSignIn={handleLogout}
            onLogin={handleLogin}
            onBack={() => setPublicPage("guest")}
          />
        )}
        {viewMode === "athlete" && user && (
          <AthleteDashboard
            teams={teams}
            user={user}
            onLogout={handleLogout}
            onRoleSwitch={handleRoleSwitch}
          />
        )}
      </div>
    </TournamentCatalog.Provider>
  )
}
