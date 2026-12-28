import type { AuthUser, UserRole } from "./mockAuth"

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:4000"

type ApiRole = "ATHLETE" | "HEAD_COACH" | "ASSISTANT_COACH" | "OFFICIAL" | "SYSTEM_ADMIN"

interface ApiAccount {
  id: string
  email: string
  fullName: string
  status: "ACTIVE" | "SUSPENDED"
  roles: ApiRole[]
}

interface ApiAuthPayload {
  account: ApiAccount
  roles: ApiRole[]
  activeRole: ApiRole | null
}

export interface ApiAuthUser extends AuthUser {
  apiRoles: ApiRole[]
}

function toFrontendRole(role: ApiRole): UserRole {
  if (role === "SYSTEM_ADMIN") return "admin"
  if (role === "OFFICIAL") return "official"
  if (role === "ATHLETE") return "athlete"
  return "coach"
}

function uniqueRoles(roles: ApiRole[]) {
  return [...new Set(roles.map(toFrontendRole))]
}

function activeFrontendRole(activeRole: ApiRole | null, roles: UserRole[]) {
  if (activeRole) return toFrontendRole(activeRole)
  return roles.length === 1 ? roles[0] : undefined
}

function mapAuthUser(payload: ApiAuthPayload): ApiAuthUser {
  const apiRoles = payload.roles?.length ? payload.roles : payload.account.roles ?? []
  const roles = uniqueRoles(apiRoles)
  const role = activeFrontendRole(payload.activeRole, roles)
  return {
    name: payload.account.fullName,
    email: payload.account.email,
    role: role ?? roles[0] ?? "athlete",
    roles,
    apiRoles,
    activeApiRole: payload.activeRole,
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 8000)
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    })
  } finally {
    window.clearTimeout(timeout)
  }
  const body = await response.json().catch(() => null) as { error?: string; message?: string } | T | null
  if (!response.ok) {
    const message = body && typeof body === "object" && "error" in body
      ? body.error
      : body && typeof body === "object" && "message" in body ? body.message : undefined
    throw new Error(message || `Request failed (${response.status})`)
  }
  return body as T
}

export async function loginWithApi(email: string, password: string) {
  const payload = await apiRequest<ApiAuthPayload>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  })
  return mapAuthUser(payload)
}

export async function registerAthleteWithApi(input: { email: string; password: string; fullName: string }) {
  const payload = await apiRequest<ApiAuthPayload>("/api/auth/register/athlete", {
    method: "POST",
    body: JSON.stringify({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      fullName: input.fullName.trim(),
    }),
  })
  return mapAuthUser(payload)
}

export async function getApiSession() {
  const payload = await apiRequest<ApiAuthPayload>("/api/auth/session")
  return mapAuthUser(payload)
}

export async function switchApiWorkspace(role: UserRole, availableApiRoles?: string[]) {
  const roleMap: Record<UserRole, ApiRole> = {
    athlete: "ATHLETE",
    coach: "HEAD_COACH",
    official: "OFFICIAL",
    admin: "SYSTEM_ADMIN",
  }
  const apiRole = role === "coach" && availableApiRoles?.includes("ASSISTANT_COACH") && !availableApiRoles.includes("HEAD_COACH")
    ? "ASSISTANT_COACH"
    : roleMap[role]
  const payload = await apiRequest<ApiAuthPayload>("/api/auth/workspace", {
    method: "POST",
    body: JSON.stringify({ role: apiRole }),
  })
  return mapAuthUser(payload)
}

export async function logoutApi() {
  await apiRequest<{ ok: true }>("/api/auth/logout", { method: "POST" })
}

export function apiErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to connect to the TaekFlow API."
}
