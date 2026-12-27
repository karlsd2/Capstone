import { athleteProfilePrefix, readAthleteProfile } from "./athleteProfiles"
import { readCoachApplications } from "./coachApplications"
import { athleteDemoAccount } from "./rosters"
import { coachingStaff, teamCoach, withApprovedStaff, type Team } from "./teams"

export type UserRole = "admin" | "official" | "coach" | "athlete"
export const labels = { admin: "System Administrator", official: "Tournament Official", coach: "Coach", athlete: "Athlete" }
export interface AuthUser {
  name: string
  email: string
  role: UserRole
  roles: UserRole[]
  /** API-backed sessions use this to distinguish a selected workspace from the picker state. */
  activeApiRole?: string | null
  /** Raw API roles are retained so a shared Coach workspace can preserve its designation. */
  apiRoles?: string[]
}

export const demoPassword = "RegionV2026!"
export const examples = [
  [athleteDemoAccount.email, "Athlete"],
  ["m.gonzales@tkdv.ph", "Head coach"],
  ["i.lopez@tkdv.ph", "Assistant coach"],
  ["elena.navarro@tkdv.ph", "Official"],
  ["admin@tkdregionv.ph", "Administrator"],
  ["r.delacruz@tkdv.ph", "Official and head coach"],
  ["celia.fernandez@email.com", "Coach under review"],
]

const provisioned = new Map<string, { name: string; role: UserRole }>([
  ["admin@tkdregionv.ph", { name: "System Administrator", role: "admin" }],
  ["elena.navarro@tkdv.ph", { name: "Elena Navarro", role: "official" }],
  ["r.delacruz@tkdv.ph", { name: "Ricardo Dela Cruz", role: "official" }],
  [athleteDemoAccount.email, { name: athleteDemoAccount.name, role: "athlete" }],
])

export const accessKey = "tkd-preview-access-v1"
export type StaffRole = "admin" | "official"
export type Access = { name: string; email: string; suspended: boolean; staffRoles: StaffRole[] }
type Change = Access & { actor: string; timestamp: string; action: string; reason: string }

// The latest change for each account is also its current access record.
export function readChanges(): Change[] {
  try { return JSON.parse(localStorage.getItem(accessKey) ?? "[]") }
  catch { return [] }
}

export function resolveAccount(email: string, teams: Team[], applications = readCoachApplications(), changes = readChanges()) {
  const key = email.trim().toLowerCase()
  const staff = provisioned.get(key)
  const profile = readAthleteProfile(key)
  const application = applications.find(item => item.email.trim().toLowerCase() === key)
  const team = withApprovedStaff(teams, applications).find(item => teamCoach(item, key))
  const coach = team && teamCoach(team, key)
  const roles = new Set<UserRole>()
  const override = changes.find(item => item.email === key)
  const staffRoles: StaffRole[] = override?.staffRoles ?? (staff && staff.role !== "athlete" && staff.role !== "coach" ? [staff.role] : [])
  staffRoles.forEach(role => roles.add(role))
  if (staff?.role === "athlete") roles.add("athlete")
  if (profile) roles.add("athlete")
  if (coach && (!application || application.status === "Approved")) roles.add("coach")
  if (!roles.size && !application && !override) return undefined
  const suspended = override?.suspended ?? false
  return {
    suspended, staffRoles, blocked: suspended || (!roles.size && !application),
    email: key, roles: [...roles], application,
    name: staff?.name ?? profile?.name ?? coach?.name ?? application?.fullName ?? override?.name ?? key,
    coachLabel: coach ? coach.designation + " · " + team?.name : "Coach · Awaiting team assignment",
  }
}

const passwordKey = (email: string) => "tkd-preview-password:" + email.trim().toLowerCase()

export type Account = NonNullable<ReturnType<typeof resolveAccount>>

export function listAccounts(teams: Team[], applications = readCoachApplications(), changes = readChanges()) {
  const emails = new Set([
    ...provisioned.keys(), ...changes.map(item => item.email),
    ...teams.flatMap(team => coachingStaff(team).map(person => person.email)),
    ...applications.map(item => item.email),
  ].map(email => email.trim().toLowerCase()))
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith(athleteProfilePrefix)) emails.add(key.slice(athleteProfilePrefix.length))
  }
  return [...emails].map(email => resolveAccount(email, teams, applications, changes))
    .filter((account): account is Account => !!account).sort((a, b) => a.name.localeCompare(b.name))
}

export function saveAccess(actor: string, next: Access, reason: string, teams: Team[], previous?: Account) {
  const changes = readChanges()
  const applications = readCoachApplications()
  const admin = resolveAccount(actor, teams, applications, changes)
  const email = next.email.trim().toLowerCase()
  if (!admin || admin.blocked || !admin.roles.includes("admin") || admin.email === email)
    throw new Error("You cannot change access for this account.")
  const current = resolveAccount(email, teams, applications, changes)
  if (current && !previous) throw new Error("This email is already registered. Manage the existing account instead.")
  if (current?.email !== previous?.email || current?.suspended !== previous?.suspended ||
      current?.roles.join() !== previous?.roles.join()) throw new Error("Access changed. Reopen this account.")
  if (!email || !next.name.trim() || !reason.trim() || next.staffRoles.some(role => role !== "admin" && role !== "official"))
    throw new Error("Provide valid account details and a reason.")
  const actions = current ? [] : ["Created account"]
  if (next.suspended !== !!current?.suspended) actions.push(next.suspended ? "Suspended" : "Restored")
  for (const role of ["official", "admin"] as const) {
    if (next.staffRoles.includes(role) !== !!current?.roles.includes(role))
      actions.push((next.staffRoles.includes(role) ? "Granted " : "Removed ") + labels[role])
  }
  if (!actions.length || (!current && !next.staffRoles.length)) throw new Error("Choose a change to save.")
  const change: Change = { ...next, email, actor, timestamp: new Date().toISOString(), action: actions.join(" · "), reason: reason.trim() }
  localStorage.setItem(accessKey, JSON.stringify([change, ...changes]))
  return change
}

// Local preview credentials. Never store the password itself.
async function derive(password: string, salt: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"])
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2", salt: encoder.encode(salt), iterations: 120000, hash: "SHA-256",
  }, key, 256)
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

export async function matchesPassword(email: string, password: string) {
  const stored = localStorage.getItem(passwordKey(email))
  if (!stored) return password === demoPassword
  const { salt, digest } = JSON.parse(stored)
  return await derive(password, salt) === digest
}

export async function storePassword(email: string, password: string) {
  const salt = crypto.randomUUID()
  const digest = await derive(password, salt)
  localStorage.setItem(passwordKey(email), JSON.stringify({ salt, digest }))
}
