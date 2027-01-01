import { readTournaments, TournamentCatalog, tournamentsStorageKey } from "./lib/tournamentCatalog"
import { addCoachActivity, readCoachApplications, type CoachApplication } from "./lib/coachApplications"
import { findTeam, mockTeams, teamCoach, withApprovedStaff, type Team } from "./lib/teams"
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
import { accessKey, resolveAccount, type AuthUser, type UserRole } from "./lib/mockAuth"
import { getApiSession, logoutApi, switchApiWorkspace } from "./lib/apiAuth"
import { tournamentStatus } from "./lib/tournamentTiming"
import { participation, readTournamentRegistrations } from "./lib/registrations"
import { publishedTeamRecords } from "./lib/rosters"
import { athleteProfilePrefix } from "./lib/athleteProfiles"
import { createTeamApi, decideCoachApplicationApi, listCoachApplicationsApi, listTeamsApi, updateTeamApi, type CoachDecisionStatus } from "./lib/apiCoach"
import { createTournamentApi, listTournamentsApi, updateTournamentApi } from "./lib/apiTournaments"
import { listPublishedCompetitionArtifactsApi } from "./lib/apiCompetition"
import { publishedScheduleKey, readScheduleData } from "./lib/matchSchedule"
import { resultsPublicationKey } from "./lib/publishedResults"
import { rankingsKey } from "./lib/publishedRankings"
import { medalTalliesKey, reportsKey } from "./lib/competitionStorage"
import type { Tournament } from "./components/TournamentDialog"

type ViewMode = UserRole | "login" | "guest" | "athlete-register" | "coach-apply" | "coach-status" | "workspaces"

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
    let mounted = true
    listPublishedCompetitionArtifactsApi().then(artifacts => {
      if (!mounted || !artifacts.length) return
      const schedules = readScheduleData<Record<string, unknown>>(publishedScheduleKey)
      const results = readScheduleData<Record<string, unknown>>(resultsPublicationKey)
      const medals = readScheduleData<Record<string, unknown>>(medalTalliesKey)
      const reports = readScheduleData<Record<string, unknown>>(reportsKey)
      let changed = false
      for (const artifact of artifacts) {
        const payload = artifact.payload as Record<string, unknown>
        if (artifact.kind === "SCHEDULE_PUBLICATION" && payload.schedule) {
          schedules[artifact.scopeKey] = payload.schedule as Record<string, unknown>
          changed = true
        }
        if (artifact.kind === "RESULT_PUBLICATION" && payload.publication) {
          results[artifact.scopeKey] = payload.publication as Record<string, unknown>
          changed = true
        }
        if (artifact.kind === "RANKING_PUBLICATION" && payload.snapshot) {
          localStorage.setItem(rankingsKey, JSON.stringify(payload.snapshot))
          changed = true
        }
        if (artifact.kind === "MEDAL_PUBLICATION" && payload.snapshot) {
          medals[artifact.scopeKey] = payload.snapshot as Record<string, unknown>
          changed = true
        }
        if (artifact.kind === "REPORT_PUBLICATION" && payload.report) {
          reports[artifact.scopeKey] = payload
          changed = true
        }
      }
      if (!changed) return
      try {
        localStorage.setItem(publishedScheduleKey, JSON.stringify(schedules))
        localStorage.setItem(resultsPublicationKey, JSON.stringify(results))
        localStorage.setItem(medalTalliesKey, JSON.stringify(medals))
        localStorage.setItem(reportsKey, JSON.stringify(reports))
      } catch { /* Keep the public API snapshot in memory on storage errors. */ }
      tick(value => value + 1)
    }).catch(() => { /* Keep the browser publication preview when the API is unavailable. */ })
    return () => { mounted = false }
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
  useEffect(() => {
    let mounted = true
    listTournamentsApi().then(nextTournaments => {
      if (!mounted || !nextTournaments.length) return
      setTournaments(nextTournaments)
      savedCatalog.current = nextTournaments
      try { localStorage.setItem(tournamentsStorageKey, JSON.stringify(nextTournaments)) } catch { /* Keep the API catalog in memory. */ }
    }).catch(() => { /* Continue with the browser catalog when the API is unavailable. */ })
    return () => { mounted = false }
  }, [])

  const [applications, setApplications] = useState(readCoachApplications)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [publicPage, setPublicPage] = useState<Exclude<ViewMode, UserRole | "workspaces">>("guest")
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
    let mounted = true
    listTeamsApi().then(nextTeams => {
      if (!mounted || !nextTeams.length) return
      const apiTeams = nextTeams.map(team => ({ ...team, apiBacked: true }))
      setSavedTeams(apiTeams)
      try { localStorage.setItem("tkd-region-v-teams", JSON.stringify(apiTeams)) } catch { /* Keep the API result in memory. */ }
    }).catch(() => { /* Continue with the existing mock teams while the API is unavailable. */ })
    return () => { mounted = false }
  }, [])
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
    const isNewTeam = !teams.some(item => item.id === team.id)
    const updated = teams.some(item => item.id === team.id)
      ? teams.map(item => item.id === team.id ? team : item)
      : [team, ...teams]
    setSavedTeams(updated)
    try {
      localStorage.setItem("tkd-region-v-teams", JSON.stringify(updated))
    } catch {
      // Team edits remain available in this session.
    }
    if (authUser?.role === "coach" && (isNewTeam || teamCoach(team, authUser.email)?.designation === "Head Coach")) {
      const request = isNewTeam ? createTeamApi({
        name: team.name,
        location: team.location,
        description: team.description,
        contactEmail: team.contactEmail,
        phone: team.phone,
      }) : updateTeamApi(team.id, {
        name: team.name,
        location: team.location,
        description: team.description,
        contactEmail: team.contactEmail,
        phone: team.phone,
      })
      request.then(apiTeam => {
        setSavedTeams(current => current.map(item => item.id === team.id || item.name === team.name ? { ...apiTeam, apiBacked: true } : item))
      }).catch(() => { /* Keep the optimistic preview team when the API is unavailable. */ })
    }
  }
  useEffect(() => {
    let mounted = true
    getApiSession()
      .then(user => { if (mounted) setAuthUser(user) })
      .catch(() => { /* A signed-out visitor receives the public guest view. */ })
      .finally(() => { if (mounted) setAuthLoading(false) })
    return () => { mounted = false }
  }, [])
  const identity = authUser ? resolveAccount(authUser.email, savedTeams, applications) : undefined
  const account = identity
  const role = authUser?.role
  const user = authUser
  const requiresWorkspace = !!authUser && authUser.roles.length > 1 && !authUser.activeApiRole
  const viewMode: ViewMode = authLoading ? "guest" : authUser
    ? requiresWorkspace ? "workspaces" : authUser.role
    : publicPage

  useEffect(() => {
    if (!authUser || (authUser.role !== "official" && authUser.role !== "admin")) return
    let mounted = true
    listCoachApplicationsApi().then(nextApplications => {
      if (mounted && nextApplications.length) setApplications(nextApplications)
    }).catch(() => { /* Keep local preview applications if the API is unavailable. */ })
    return () => { mounted = false }
  }, [authUser?.email, authUser?.role])

  function handleLogin(nextUser: AuthUser) {
    const current = readCoachApplications()
    setApplications(current)
    setPublicPage("login")
    setAuthUser(nextUser)
  }

  async function persistTournament(item: Tournament, isNew: boolean) {
    try {
      const saved = isNew ? await createTournamentApi(item) : await updateTournamentApi(item.id, item)
      setTournaments(current => isNew ? [saved, ...current] : current.map(existing => existing.id === saved.id ? saved : existing))
      return saved
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : ""
      if (!/failed to fetch|network|aborted|authentication required|workspace is not authorized|database is not configured/i.test(message)) throw failure
      setTournaments(current => isNew ? [item, ...current] : current.map(existing => existing.id === item.id ? item : existing))
      return item
    }
  }

  async function handleLogout() {
    try { await logoutApi() } catch { /* A missing API session is already signed out. */ }
    setAuthUser(null)
    setPublicPage("login")
  }

  async function handleRoleSwitch(next: UserRole) {
    if (!authUser?.roles.includes(next)) return
    try {
      setAuthUser(await switchApiWorkspace(next, authUser.apiRoles))
    } catch {
      // Keep the current workspace active when the API rejects an unassigned role.
    }
  }

  async function handleCoachDecision(application: CoachApplication, decision: CoachDecisionStatus, remarks: string) {
    const result = await decideCoachApplicationApi(application.id, decision, remarks)
    setApplications(current => current.map(item => item.id === result.application.id ? result.application : item))
    if (result.team) {
      setSavedTeams(current => current.some(item => item.id === result.team!.id)
        ? current.map(item => item.id === result.team!.id ? { ...result.team!, apiBacked: true } : item)
        : [{ ...result.team!, apiBacked: true }, ...current])
    }
    return result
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
        {viewMode === "workspaces" && user && (
          <WorkspacePicker account={user} choose={handleRoleSwitch} logout={handleLogout} />
        )}
        {(viewMode === "coach-apply" || viewMode === "coach-status") && (
          <>
            <header className="border-b border-slate-200 bg-white">
              <div className="mx-auto flex max-w-5xl px-4 py-3 sm:px-6 lg:px-8"><Brand /></div>
            </header>
            <CoachApplicationPortal existingTeams={teams} initialMode={viewMode === "coach-apply" ? "apply" : "status"}
              initialApplication={account?.application} onLogin={handleLogout}
              onBack={() => { setAuthUser(null); setPublicPage("guest") }} />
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
            onCoachDecision={handleCoachDecision}
            onTournamentSave={persistTournament}
          />
        )}
        {viewMode === "admin" && user?.role === "admin" && (
          <AdminDashboard teams={teams} applications={applications} setApplications={setApplications}
            onSaveTeam={saveTeam} user={user} onLogout={handleLogout} onRoleSwitch={handleRoleSwitch}
            apiEnabled={Boolean(user.apiRoles?.includes("SYSTEM_ADMIN"))} />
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
