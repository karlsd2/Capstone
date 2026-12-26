// Run with node --test tests/seasonMigration.mjs. No real browser data is accessed.
import { after, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "vite"

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: "custom",
})
after(() => server.close())
const load = name => server.ssrLoadModule("/src/app/lib/" + name + ".ts")
const { initializeSeason, seasonVersionKey } = await load("initializeSeason")
const { legacyTournaments } = await load("legacySamples")
const { seasonTournaments, seasonRegistrations } = await load("sampleSeason")
const { mockTeams } = await load("teams")
const { seedApplications } = await load("coachApplications")
const { sampleRosterRequests } = await load("rosters")
const { scheduleSource } = await load("matchSchedule")
const { resultPublication } = await load("publishedResults")
const { officialReport } = await load("officialReports")

class MemoryStore extends Map {
  getItem(key) { return this.get(key) ?? null }
  setItem(key, value) { this.set(key, value) }
  removeItem(key) { this.delete(key) }
  write(key, value) { this.set(key, JSON.stringify(value)) }
  read(key) { return JSON.parse(this.get(key)) }
}

const catalog = "tkd-tournament-catalog"
const registrations = "tkd-tournament-registrations"
const draws = "tkd-competition-draws"
const drafts = "tkd-schedule-drafts"
const results = "tkd-competition-results"
const published = "tkd-published-competition-results"
const rankings = "tkd-published-rankings"
const oldEntry = {
  id: 8, athleteName: "Ana Cruz", team: "Naga TKD Academy", coach: "Marites Gonzales",
  age: 16, division: "Kyorugi – Junior Female", weight: "-44kg", belt: "Red Belt",
  status: "approved", tournament: legacyTournaments[0].name, submittedAt: "2026-05-18",
}

const { tournamentStatus, registrationError } = await load("tournamentTiming")
const { submitTournamentRegistration, readTournamentRegistrations } = await load("registrations")
const { createCoachApplication, updateCoachApplication, readCoachApplications } = await load("coachApplications")
const { assignmentError, withApprovedStaff } = await load("teams")
const { resolveAccount } = await load("mockAuth")
const { saveRosterRequests, rosterForTeam, publishedTeamRecords } = await load("rosters")
const { removeTournamentRegistration, participation, divisionLabel } = await load("registrations")
const { generateSchedule, defaultSettings, publicScheduleRows, publishedScheduleKey, publishedAthleteSchedule } = await load("matchSchedule")
const { createResultBook, updateOutcome, getActivityEntrants, summarizeResults, defaultMedalWeights } = await load("competitionResults")
const { publishResults, publishedCompetitionSchedules, readPublishedResults } = await load("publishedResults")
const { buildRankingSnapshot, athleteStandings, readPublishedRankings } = await load("publishedRankings")

function isolatedStore(t) {
  const store = new MemoryStore()
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true })
  t.after(() => prior ? Object.defineProperty(globalThis, "localStorage", prior) : delete globalThis.localStorage)
  return store
}

test("approval assigns one head, multiple assistants and an accepted roster without duplicate teams", t => {
  isolatedStore(t)
  const application = createCoachApplication({ ...seedApplications[1], teamName: "Test Club", email: "head@example.test",
    teamType: "new", designation: "Head Coach" })
  const account = () => resolveAccount(application.email, mockTeams)
  assert.deepEqual(account().roles, [])
  updateCoachApplication({ ...application, status: "Approved" })
  assert.deepEqual(account().roles, ["coach"])
  for (const name of ["one", "two"]) {
    const assistant = createCoachApplication({ ...application, teamType: "existing", email: name + "@example.test", designation: "Assistant Coach" })
    updateCoachApplication({ ...assistant, status: "Approved" })
  }
  const apps = readCoachApplications()
  const teams = withApprovedStaff(withApprovedStaff(mockTeams, apps), apps)
  const clubs = teams.filter(team => team.name === "Test Club")
  assert.equal(clubs.length, 1)
  const [club] = clubs
  assert.equal(club.headCoach.email, application.email)
  assert.equal(club.assistants.length, 2)
  assert.ok(assignmentError(club, "Head Coach", "another@example.test"))
  const request = { id: 1, name: "Test Member", athleteId: "test-1", category: "Senior", status: "Pending" }
  for (const status of ["Pending", "Rejected", "Accepted"]) {
    saveRosterRequests(club.id, [{ ...request, status }])
    assert.equal(rosterForTeam(club).length, status === "Accepted" ? 1 : 0)
    assert.equal(publishedTeamRecords([club])[0].athletes, status === "Accepted" ? 1 : 0)
  }
})

test("removal invalidates only the affected schedule and allows corrected registration", t => {
  const store = isolatedStore(t)
  const event = { id: "cup", name: "Cup", date: "2090-09-01", endDate: "2090-09-01", status: "Registration Open" }
  store.write(catalog, [event])
  const entry = { ...oldEntry, tournament: event.name, status: "pending" }
  store.write(registrations, [entry])
  assert.equal(readTournamentRegistrations()[0].status, "approved")
  for (const key of [drafts, publishedScheduleKey]) store.write(key, { cup: { activities: [] }, other: {} })
  store.write(draws, { cup: { [divisionLabel(entry)]: {}, otherDivision: {} } })
  const remove = (reason = "Wrong weight") => removeTournamentRegistration(event.id, entry, "Official", reason, new Set())
  assert.throws(() => remove("  "), /reason/)
  store.write(results, { cup: { outcomes: { one: {} } } })
  assert.throws(() => remove(), /locked/)
  assert.ok(store.read(publishedScheduleKey).cup)
  store.write(results, {})
  assert.equal(remove()[0].remarks, "Wrong weight")
  for (const key of [drafts, publishedScheduleKey]) assert.deepEqual(store.read(key), { other: {} })
  assert.deepEqual(store.read(draws), { cup: { otherDivision: {} } })
  assert.equal(submitTournamentRegistration(event.id, entry).at(-1).status, "approved")
  assert.throws(() => submitTournamentRegistration(event.id, entry), /already/)
})

test("registration, both draws, schedule, results, medal and belt totals, and independent publications", t => {
  const store = isolatedStore(t)
  const event = { id: "test-cup", name: "Test Cup", registrationName: "Original Cup", date: "2090-09-01",
    endDate: "2090-09-01", status: "Registration Open" }
  store.write(catalog, [event])
  let entries
  for (let i = 0; i < 7; i++) {
    const entry = { athleteName: i < 2 ? "Same Name" : "Athlete " + i, athleteId: "id-" + i,
      tournament: event.registrationName, team: "Test Club", age: 22, coach: "Test Coach",
      division: i < 4 ? "Kyorugi / Senior" : "Poomsae / Senior", weight: "-68kg", belt: i < 4 ? "Red Belt" : "Blue Belt" }
    entries = submitTournamentRegistration(event.id, entry)
    const registered = entries.at(-1)
    assert.equal(registered.status, "approved")
    if (i === 6) {
      const remove = teams => removeTournamentRegistration(event.id, registered, "Official", "Wrong division", teams)
      assert.throws(() => remove(new Set(["test club"])), /Another official/)
      entries = remove(new Set())
      assert.equal(entries.at(-1).status, "removed")
      assert.throws(() => remove(new Set()), /changed/)
    }
  }
  assert.equal(participation(event, entries).athletes, 6)
  const draw = { [divisionLabel(entries[0])]: { seedOrder: [4, 3, 2, 1] }, [divisionLabel(entries[4])]: { forms: ["Koryo"] } }
  const draft = generateSchedule(entries, event, defaultSettings, draw)
  store.write(drafts, { [event.id]: draft })
  assert.equal(draft.activities.length, 5)
  assert.deepEqual(publishedCompetitionSchedules(), {})
  store.write(publishedScheduleKey, { [event.id]: { tournament: event.name, activities: publicScheduleRows(draft.activities, entries) } })
  let book = createResultBook(event, entries, draft, draw)
  const asOf = new Date("2090-09-02T12:00:00Z")
  assert.equal(buildRankingSnapshot([book], defaultMedalWeights, asOf).pending, 1)
  for (const row of book.activities) {
    const audit = { recordedBy: "Test Official", recordedAt: asOf.toISOString(), event: row.event }
    book = updateOutcome(book, row, row.event === "Kyorugi"
      ? { ...audit, winnerId: getActivityEntrants(book, row)[0].id, method: "Points", scores: [2, 0] }
      : { ...audit, score: row.id === "P-1" ? 8 : 7 })
  }
  store.write(results, { [event.id]: book })
  const totals = summarizeResults([book])
  assert.equal(totals.athletes.length, 6)
  assert.equal(totals.teams[0].gold, 2)
  assert.deepEqual(totals.belts.map(row => row.gold).sort(), [1, 1])
  assert.deepEqual(readPublishedResults(), {})
  const final = () => publishedCompetitionSchedules()[event.id].activities.find(row => row.round === "Final")
  assert.match(final().competitors, /Winner of/)
  const publication = resultPublication(book)
  publishResults(event.id, publication)
  assert.equal(readPublishedResults()[event.id].placements.length, 6)
  assert.doesNotMatch(final().competitors, /Winner of/)
  assert.equal(publishedAthleteSchedule(publishedCompetitionSchedules()[event.id], final().participants[0]).length, 2)
  assert.equal(readPublishedRankings(), undefined)
  const { snapshot, complete } = buildRankingSnapshot([book], defaultMedalWeights, asOf)
  assert.equal(complete, 1)
  store.write(rankings, snapshot)
  assert.equal(athleteStandings(readPublishedRankings(), "2090-09-02").length, 6)
  publishResults(event.id, { ...publication, outcomes: publication.outcomes.map(({ athleteId, ...row }) => row) })
  assert.doesNotMatch(final().competitors, /Winner of/)
  assert.throws(() => updateOutcome(book, book.activities[0]), /dependent rounds/)
})
const timed = { ...legacyTournaments[0], startsAt: "09:00", endsAt: "17:00",
  registrationOpens: "2026-06-01T08:00", registrationDeadline: "2026-07-10T18:00" }

test("Philippine registration and competition boundaries apply across time zones", () => {
  const status = utc => tournamentStatus(timed, Date.parse(utc))
  assert.equal(status("2026-05-31T23:59:59Z"), "Upcoming")
  assert.equal(status("2026-06-01T00:00:00Z"), "Registration Open")
  assert.equal(status("2026-07-10T10:00:00Z"), "Registration Closed")
  assert.equal(status("2026-07-15T01:00:00Z"), "Ongoing")
  assert.equal(status("2026-07-16T08:59:59Z"), "Ongoing")
  assert.equal(status("2026-07-16T09:00:00Z"), "Completed")
  assert.equal(tournamentStatus(legacyTournaments[0], Date.parse("2026-07-16T16:00:00Z")), "Completed")
  assert.equal(tournamentStatus({ ...timed, status: "Cancelled" }, Date.parse("2026-12-20")), "Cancelled")
  assert.ok(registrationError({ ...timed, registrationDeadline: timed.registrationOpens }))
  assert.ok(registrationError({ ...timed, registrationDeadline: timed.date + "T09:00" }))
})

test("stale forms cannot bypass early closure, the deadline or cancellation", t => {
  const store = new MemoryStore()
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true })
  t.after(() => prior ? Object.defineProperty(globalThis, "localStorage", prior) : delete globalThis.localStorage)
  const save = changes => store.write(catalog, [{ ...timed, ...changes }])
  const submit = () => submitTournamentRegistration(timed.id, oldEntry)
  t.mock.method(Date, "now", () => Date.parse("2026-07-10T10:00:00Z"))
  save({})
  assert.throws(submit, /closed/)
  const extended = { registrationDeadline: "2026-07-11T18:00" }
  save({ ...extended, registrationClosedEarly: true })
  assert.throws(submit, /closed/)
  save({ ...extended, status: "Cancelled" })
  assert.throws(submit, /closed/)
  assert.equal(store.has(registrations), false)
  save(extended)
  assert.equal(submit().length, 1)
})

test("fresh and legacy browser stores produce the same connected season", () => {
  const store = new MemoryStore()
  store.write(catalog, [...legacyTournaments].reverse())
  store.write(registrations, [oldEntry])
  store.write(drafts, {})
  store.write(results, {})
  initializeSeason(store)
  const fresh = new MemoryStore()
  initializeSeason(fresh)
  assert.deepEqual(new Map(store), new Map(fresh))
  const events = store.read(catalog)
  const entries = store.read(registrations)
  const books = store.read(results)
  const schedules = store.read(drafts)
  const seeds = store.read(draws)
  const snapshot = store.read(rankings)
  assert.deepEqual(events, seasonTournaments)
  assert.deepEqual(entries, seasonRegistrations)
  for (const event of events) {
    const draft = schedules[event.id]
    if (!draft) continue
    const group = entries.filter(entry => entry.tournament === event.name)
    assert.equal(draft.source, scheduleSource(group, event, seeds[event.id]))
    if (!books[event.id]) continue
    const { publishedAt, ...publicData } = store.read(published)[event.id]
    assert.ok(publishedAt)
    assert.deepEqual(publicData, resultPublication(books[event.id]))
  }
  const report = officialReport(events, entries, books, schedules, seeds, snapshot.weights,
    { tournament: "", division: "", from: "", to: "" })
  assert.deepEqual([entries.length, report.scheduled, report.recorded], [94, 68, 47])
  assert.deepEqual(report.medals, snapshot.teams)
  assert.equal(report.medals.reduce((sum, team) => sum + team.total, 0), 38)
})

test("mixed data preserves custom records, roster decisions, credentials and colliding IDs", () => {
  const store = new MemoryStore()
  const custom = { ...legacyTournaments[0], name: "District Trials", id: "custom" }
  const entry = { ...oldEntry, athleteId: "ATH-USER", id: 10001, tournament: custom.name }
  const userProfile = "tkd-athlete-profile:p.santos@tkdv.ph"
  const requests = "tkd-coach-join-requests:1"
  const protectedKeys = [userProfile, "tkd-preview-access-v1", "tkd-preview-password:user@example.org", "unrelated"]
  for (const key of protectedKeys) store.write(key, { owner: "person" })
  store.write(catalog, [custom, ...legacyTournaments])
  store.write(registrations, [oldEntry, entry])
  store.write(draws, { custom: { division: { seedOrder: [10001] } } })
  store.write(requests, [{ ...sampleRosterRequests[0], name: "Juan Dela Cruz", requestDate: "October 5, 2026" },
    { ...sampleRosterRequests[1], status: "Accepted" }])
  store.write("tkd-belt-promotion-events", { keep: { id: "keep", name: "Club grading" } })
  initializeSeason(store)
  assert.deepEqual(store.read(catalog), [...seasonTournaments, custom])
  assert.deepEqual(store.read(registrations)[0], entry)
  assert.equal(new Set(store.read(registrations).map(row => row.id)).size, 95)
  const group = store.read(registrations).filter(row => row.tournament === seasonTournaments[0].name)
  assert.equal(store.read(drafts)["pili-2026"].source, scheduleSource(group, seasonTournaments[0], store.read(draws)["pili-2026"]))
  assert.deepEqual(store.read(draws).custom.division.seedOrder, [10001])
  assert.deepEqual(store.read(requests)[0], sampleRosterRequests[0])
  assert.equal(store.read(requests)[1].status, "Accepted")
  assert.equal(store.read("tkd-belt-promotion-events").keep.name, "Club grading")
  for (const key of protectedKeys) assert.deepEqual(store.read(key), { owner: "person" })
  store.write(results, {})
  store.write(registrations, [entry])
  const before = new Map(store)
  initializeSeason(store)
  assert.deepEqual(new Map(store), before)
})

test("manual edits and linked work protect an otherwise identical event", () => {
  const store = new MemoryStore()
  const [first, second, third] = legacyTournaments
  const edited = { ...second, divisions: [{ ...second.divisions[0], weight: "Above 68 kg to 74 kg" }] }
  const reviewed = { ...oldEntry, tournament: third.name, reviewedBy: "Local official" }
  store.write(catalog, [first, edited, third])
  store.write(registrations, [oldEntry, reviewed])
  store.write(draws, { camsur: { final: { seedOrder: [8] } } })
  initializeSeason(store)
  assert.deepEqual(store.read(catalog).slice(-3), [first, edited, third])
  assert.deepEqual(store.read(registrations).slice(0, 2), [oldEntry, reviewed])
})

test("stored directory defaults update without changing contact edits or real coach applications", () => {
  const store = new MemoryStore()
  const team = { ...mockTeams[0], phone: "custom", athletes: 12, tournaments: 4, wins: 32,
    losses: 11, gold: 8, silver: 4, bronze: 3 }
  store.write("tkd-region-v-teams", [team, ...mockTeams.slice(1)])
  const [head, applicant] = seedApplications
  const saved = { ...applicant, status: "Approved", administratorRemarks: "Local decision" }
  store.write("tkd-region-v-coach-applications", [
    { ...head, contact: "+63 917 987 6543", history: [head.history[0], { ...head.history[1], actor: "Tournament Official" }] },
    saved,
  ])
  initializeSeason(store)
  assert.deepEqual(store.read("tkd-region-v-coach-applications"), [head, saved])
  const refreshed = store.read("tkd-region-v-teams")[0]
  assert.equal(refreshed.phone, "custom")
  assert.equal(refreshed.athletes, 5)
  assert.equal(refreshed.wins, store.read(rankings).teams.find(row => row.team === team.name).wins)
})

test("an earlier installation with no version marker keeps user changes and publication boundaries", () => {
  const store = new MemoryStore()
  initializeSeason(store)
  store.delete(seasonVersionKey)
  const entries = store.read(registrations)
  const entry = entries.find(item => item.status === "removed")
  entry.status = "approved"
  entry.reviewedBy = "Local official"
  store.write(registrations, entries)
  store.write(published, {})
  store.write("tkd-belt-records", { custom: { email: "p.santos@tkdv.ph", belt: "Black Belt" } })
  const before = new Map(store)
  initializeSeason(store)
  before.set(seasonVersionKey, "1")
  assert.deepEqual(new Map(store), before)
})

test("invalid JSON or storage exhaustion leaves the original records available for retry", () => {
  const store = new MemoryStore()
  store.set(catalog, "invalid")
  assert.throws(() => initializeSeason(store))
  assert.equal(store.get(catalog), "invalid")
  store.write(catalog, legacyTournaments)
  store.write(registrations, [oldEntry])
  const before = new Map(store)
  store.setItem = (key, value) => {
    if (key === published) throw new Error("quota")
    store.set(key, value)
  }
  assert.throws(() => initializeSeason(store), /quota/)
  assert.deepEqual(new Map(store), before)
  assert.equal(store.has(seasonVersionKey), false)
})
