import { athleteDemoAccount, seasonOfficial, seasonRegistrations, seasonRoster, seasonTournaments } from "./sampleSeason"
import { divisionLabel, registrationStorageKey, type Registration } from "./registrations"
import { drawSettingsKey, type TournamentDrawSettings } from "./competitionDraw"
import { defaultSettings, draftScheduleKey, generateSchedule, publicScheduleRows, publishedScheduleKey,
  type PublishedSchedule, type ScheduleDraft } from "./matchSchedule"
import { createResultBook, defaultMedalWeights, getActivityEntrants, resultsKey, updateOutcome, type ResultBook } from "./competitionResults"
import { resultPublication, resultsPublicationKey, type PublishedResults } from "./publishedResults"
import { buildRankingSnapshot, rankingsKey, type RankingSnapshot } from "./publishedRankings"
import { tournamentsStorageKey } from "./tournamentCatalog"
import { athleteProfilePrefix, type AthleteProfile } from "./athleteProfiles"
import { beltRecordKey, beltRecordsKey, eventsKey, promotionEligibility, submitPromotion, type BeltRecord, type PromotionEvent } from "./beltPromotions"
import { mockTeams, type Team } from "./teams"
import { APPLICATIONS_KEY, type CoachApplication } from "./coachApplications"
import { publishedTeamStats, requestKey, sampleRosterRequests, type RosterJoinRequest } from "./rosters"
import { hasOldStats, legacyTournaments, oldRegistration, sameRecord, updateApplication, updateRequest, updateTeam } from "./legacySamples"
import type { Tournament } from "../components/TournamentDialog"

function drawFor(entries: Registration[], november: boolean): TournamentDrawSettings {
  const draw: TournamentDrawSettings = {}
  for (const division of new Set(entries.map(divisionLabel))) {
    const ids = entries.filter(entry => divisionLabel(entry) === division).map(entry => entry.id)
    if (division.startsWith("Poomsae")) {
      draw[division] = { forms: november ? ["Taegeuk Pal Jang", "Koryo"] : ["Koryo", "Keumgang"] }
    } else {
      const offset = (Object.keys(draw).length + (november ? 2 : 0)) % ids.length
      draw[division] = { seedOrder: [...ids.slice(offset), ...ids.slice(0, offset)] }
    }
  }
  return draw
}

function scoreCompetition(initial: ResultBook, november: boolean) {
  let book = initial
  const formScores = november ? [7.82, 8.16, 7.94, 7.56, 8.23, 7.73] : [8.08, 7.91, 8.21, 7.68, 7.84]
  const redWins = new Set(november ? [1, 4, 6, 8, 9, 12, 14, 15, 18, 19] : [2, 4, 5, 7, 8, 11, 14, 16])
  let bout = 0
  let performance = 0
  for (const row of book.activities) {
    const recordedAt = new Date(Date.parse(row.date + "T00:00:00+08:00") + (row.start + row.duration) * 60000).toISOString()
    const audit = { recordedAt, recordedBy: seasonOfficial, notes: "" }
    if (row.event === "Poomsae") {
      book = updateOutcome(book, row, { ...audit, event: row.event, score: formScores[performance++] })
    } else {
      const red = redWins.has(++bout)
      const winner = getActivityEntrants(book, row)[red ? 1 : 0]
      if (!winner) throw new Error("Missing qualifier for " + row.id)
      const loserRounds = bout % 3 === 0 || row.placementOnLoss === 2 ? 1 : 0
      book = updateOutcome(book, row, { ...audit, event: row.event, winnerId: winner.id,
        method: "Points", scores: red ? [loserRounds, 2] : [2, loserRounds] })
    }
  }
  return book
}

function buildSeason(tournaments: Tournament[], registrations: Registration[]) {
  const draws: Record<string, TournamentDrawSettings> = {}
  const drafts: Record<string, ScheduleDraft> = {}
  const schedules: Record<string, PublishedSchedule> = {}
  const books: Record<string, ResultBook> = {}
  const results: Record<string, PublishedResults> = {}
  for (const tournament of tournaments) {
    if (tournament.status !== "Completed" && tournament.status !== "Registration Closed") continue
    const { id, name, date } = tournament
    const entries = registrations.filter(entry => entry.tournament === name && entry.status === "approved")
    const november = id === "legazpi-2026"
    const draw = draws[id] = drawFor(entries, november)
    const draft = drafts[id] = generateSchedule(entries, tournament, defaultSettings, draw)
    const sorted = [...draft.activities].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.area - b.area)
    schedules[id] = {
      tournament: name, activities: publicScheduleRows(sorted, entries),
      publishedAt: new Date(Date.parse(date + "T04:00:00Z") - 7 * 86400000).toISOString(),
    }
    if (tournament.status !== "Completed") continue
    const book = createResultBook(tournament, entries, draft, draw)
    if (!book) throw new Error("Invalid competition schedule for " + name)
    books[id] = scoreCompetition(book, november)
    results[id] = { ...resultPublication(books[id]), publishedAt: date + "T08:00:00.000Z" }
  }
  return { draws, drafts, schedules, books, results }
}

function promotionData(books: ResultBook[]) {
  const team = mockTeams[0]
  const athlete = seasonRoster(team.id).find(row => row.name === athleteDemoAccount.name)!
  const { name, gender, athleteId, belt, division } = athlete
  const profile: AthleteProfile = {
    name, gender, id: athleteId, division, birthdate: athlete.birthdate!, weightKg: athlete.weightKg!,
    phone: "+63 917 528 4063", address: "Concepcion Pequeña, Naga City",
    emergencyContact: "Rosa Santos (mother) · +63 918 362 5784",
    beltClaim: { rank: belt, awardedOn: "2026-03-21", status: "Verified", credentialName: "Pedro-Santos-Red-Belt.pdf",
      credentialType: "application/pdf", submittedAt: "2026-09-28T03:00:00Z",
      reviewedBy: team.headCoach.name, reviewedAt: "2026-09-30T05:00:00Z" },
  }
  const event: PromotionEvent = {
    id: "naga-dan-2027", name: "Naga City Dan Promotion Examination", date: "2027-01-09", endDate: "2027-01-10",
    venue: "Naga City Coliseum", createdBy: seasonOfficial, open: true,
  }
  const key = beltRecordKey(team.id, athleteId)
  const record: BeltRecord = {
    athlete: { key, name, belt, team: team.name }, belt, since: profile.beltClaim!.awardedOn, email: athleteDemoAccount.email,
    verified: { by: seasonOfficial, at: "2026-10-01T02:30:00Z" }, applications: [],
  }
  const pending = promotionEligibility(record, books, "2026-12-14").eligible
    ? submitPromotion(record, books, "1st Dan Black Belt", team.headCoach.name, event, new Date("2026-12-14T02:00:00Z"))
    : undefined
  return { event, profile, pending }
}

export const seasonVersionKey = "tkd-sample-season-v2"

// Stage every affected store before writing, then mark the migration complete last.
// A quota error must not leave results linked to a different set of registrations.
class SeasonUpdate {
  private before = new Map<string, string | null>()
  private after = new Map<string, string>()

  constructor(private storage: Storage) {}

  read<T>(key: string, fallback: T): T {
    const raw = this.storage.getItem(key)
    this.before.set(key, raw)
    if (raw === null) return fallback
    const value = JSON.parse(raw)
    if (!value || typeof value !== "object" || Array.isArray(value) !== Array.isArray(fallback))
      throw new Error("Unexpected data in " + key)
    return value
  }

  exists(key: string) {
    return this.before.get(key) != null
  }

  put(key: string, value: unknown) {
    const raw = JSON.stringify(value)
    if (raw !== this.before.get(key)) this.after.set(key, raw)
  }

  commit() {
    const written: string[] = []
    try {
      for (const [key, value] of this.after) {
        if (this.storage.getItem(key) !== this.before.get(key)) throw new Error("Data changed during the sample upgrade")
        this.storage.setItem(key, value)
        written.push(key)
      }
      this.storage.setItem(seasonVersionKey, "1")
    } catch (error) {
      for (const key of written.reverse()) {
        if (this.storage.getItem(key) !== this.after.get(key)) continue
        const previous = this.before.get(key)
        if (previous == null) this.storage.removeItem(key)
        else this.storage.setItem(key, previous)
      }
      throw error
    }
  }
}

function mergeRankings(update: SeasonUpdate, previous: ResultBook[], added: ResultBook[]) {
  if (!added.length) return
  const saved = update.read<RankingSnapshot | undefined>(rankingsKey, undefined)
  const weights = saved?.weights ?? update.read("tkd-medal-weights", defaultMedalWeights)
  const date = new Date("2026-11-23T04:00:00Z")
  if (!saved || !Object.keys(saved).length) {
    update.put(rankingsKey, buildRankingSnapshot(added, weights, date).snapshot)
    return
  }

  // Only extend a publication if its previous contents can be reproduced exactly.
  // This prevents publishing an Official's unannounced result corrections.
  const published = new Date(saved.publishedAt)
  if (!Number.isFinite(published.getTime())) return
  const asOf = new Date(Math.max(+date, +published))
  const original = buildRankingSnapshot(previous, weights, published).snapshot
  if (!sameRecord(original, saved) || !sameRecord(buildRankingSnapshot(previous, weights, asOf).snapshot.awards, saved.awards)) return
  const next = buildRankingSnapshot([...previous, ...added], weights, asOf).snapshot
  update.put(rankingsKey, next)
}

function migratePeople(update: SeasonUpdate, books: ResultBook[], publications: PublishedResults[]) {
  const coaches = update.read<CoachApplication[]>(APPLICATIONS_KEY, [])
  if (coaches.length) update.put(APPLICATIONS_KEY, coaches.map(updateApplication))
  const requests = update.read<RosterJoinRequest[]>(requestKey(1), sampleRosterRequests).map(updateRequest)
  if (update.exists(requestKey(1))) update.put(requestKey(1), requests)

  const teams = update.read<Team[]>("tkd-region-v-teams", [])
  if (update.exists("tkd-region-v-teams")) {
    const refreshed = teams.map(team => {
      const club = updateTeam(team)
      if (club === team || !hasOldStats(team)) return club
      const roster = new Set(seasonRoster(team.id).map(athlete => athlete.athleteId))
      const joins = team.id === 1 ? requests : update.read<RosterJoinRequest[]>(requestKey(team.id), [])
      for (const join of joins) if (join.status === "Accepted") roster.add(join.athleteId)
      return { ...club, athletes: roster.size, ...publishedTeamStats(team, publications) }
    })
    for (const team of mockTeams) {
      if (!refreshed.some(item => item.id === team.id || item.name === team.name)) refreshed.push(team)
    }
    update.put("tkd-region-v-teams", refreshed)
  }

  if (books.length !== 2) return
  const { event, profile, pending } = promotionData(books)
  const events = update.read<Record<string, PromotionEvent>>(eventsKey, {})
  if (!events[event.id] && !Object.values(events).some(item => item.name === event.name)) {
    events[event.id] = event
    update.put(eventsKey, events)
  }

  // The demo login can have a real profile edit or belt decision. Never replace either.
  const profileKey = athleteProfilePrefix + athleteDemoAccount.email
  const savedProfile = update.read<AthleteProfile | undefined>(profileKey, undefined)
  const belts = update.read<Record<string, BeltRecord>>(beltRecordsKey, {})
  const member = requests.find(row => row.athleteId === profile.id)
  if (!pending || !sameRecord(member, sampleRosterRequests[2]) || (savedProfile && !sameRecord(savedProfile, profile)) ||
      belts[pending.athlete.key] || Object.values(belts).some(record => record.email === pending.email)) return
  if (!savedProfile) update.put(profileKey, profile)
  if (sameRecord(events[event.id], event)) {
    belts[pending.athlete.key] = pending
    update.put(beltRecordsKey, belts)
  }
}

export function initializeSeason(storage: Storage = localStorage) {
  const update = new SeasonUpdate(storage)
  const catalog = update.read<Tournament[]>(tournamentsStorageKey, []).map(item => {
    const sample = seasonTournaments.find(event => event.id === item.id)
    if (!sample || item.registrationOpens || item.registrationDeadline) return item
    const { registrationOpens, registrationDeadline, ...prior } = sample
    return sameRecord(item, prior) ? sample : item
  })
  if (storage.getItem(seasonVersionKey) === "1") {
    if (catalog.some(item => seasonTournaments.includes(item))) {
      update.put(tournamentsStorageKey, catalog)
      update.commit()
    }
    return
  }
  const registrations = update.read<Registration[]>(registrationStorageKey, [])
  const draws = update.read<Record<string, TournamentDrawSettings>>(drawSettingsKey, {})
  const drafts = update.read<Record<string, ScheduleDraft>>(draftScheduleKey, {})
  const schedules = update.read<Record<string, PublishedSchedule>>(publishedScheduleKey, {})
  const books = update.read<Record<string, ResultBook>>(resultsKey, {})
  const results = update.read<Record<string, PublishedResults>>(resultsPublicationKey, {})
  const linked = (id: string) => Boolean(books[id] || results[id] || drafts[id] || schedules[id] || Object.keys(draws[id] ?? {}).length)

  // A saved bracket, publication or match is user work, even if it started from a demo.
  const removable = legacyTournaments.filter(old => !linked(old.id) &&
    !catalog.some(item => (item.id === old.id || (item.registrationName ?? item.name) === old.name) && !sameRecord(item, old)))
  const kept = registrations.filter(entry => !removable.some(old => old.name === entry.tournament) || !oldRegistration(entry))
  const retained = catalog.filter(item => !removable.some(old => sameRecord(item, old) &&
    !kept.some(entry => entry.tournament === old.name)))
  for (const old of removable) {
    if (!retained.some(item => item.id === old.id)) delete draws[old.id]
  }

  // Reserved sample IDs are never reused for a saved event or a coach's registration.
  const additions = seasonTournaments.filter(event => {
    const match = retained.find(item => item.id === event.id || item.name === event.name || item.registrationName === event.name)
    return (!match || sameRecord(match, event)) && !linked(event.id) && !kept.some(entry => entry.tournament === event.name)
  })
  const used = new Set(kept.map(entry => entry.id))
  let nextId = Math.max(...seasonRegistrations.map(entry => entry.id))
  const incoming = seasonRegistrations.filter(entry => additions.some(item => item.name === entry.tournament))
    .map(entry => {
      if (!used.has(entry.id)) return entry
      do { nextId++ } while (used.has(nextId))
      return { ...entry, id: nextId }
    })
  const seed = buildSeason(additions, incoming)
  const added = Object.values(seed.books)
  mergeRankings(update, Object.values(books), added)
  const merged = { ...books, ...seed.books }
  const publications = { ...results, ...seed.results }
  const sampleBooks = seasonTournaments.filter(item => item.status === "Completed" && merged[item.id]?.tournament === item.name)
    .map(item => merged[item.id])
  migratePeople(update, sampleBooks, Object.values(publications))

  update.put(tournamentsStorageKey, [...additions.filter(event => !retained.some(item => item.id === event.id)), ...retained])
  update.put(registrationStorageKey, [...kept, ...incoming])
  update.put(drawSettingsKey, { ...draws, ...seed.draws })
  update.put(draftScheduleKey, { ...drafts, ...seed.drafts })
  update.put(publishedScheduleKey, { ...schedules, ...seed.schedules })
  update.put(resultsKey, merged)
  update.put(resultsPublicationKey, publications)
  update.commit()
}
