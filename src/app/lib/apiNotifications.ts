import { apiRequest } from "./apiAuth"

export type ApiNotification = {
  id: string
  title: string
  message: string
  category: string
  link: string | null
  metadata?: unknown
  readAt: string | null
  createdAt: string
  read: boolean
}

export type ApiActivityLog = {
  id: string
  actorName: string
  action: string
  category: string
  targetType: string | null
  targetId: string | null
  targetLabel: string | null
  details: string | null
  createdAt: string
}

export async function listNotificationsApi(unreadOnly = false) {
  const result = await apiRequest<{ notifications: ApiNotification[] }>(`/api/notifications?unreadOnly=${unreadOnly}`)
  return result.notifications
}

export async function markNotificationReadApi(id: string) {
  return apiRequest<{ updated: boolean }>(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" })
}

export async function markAllNotificationsReadApi() {
  return apiRequest<{ updated: number }>("/api/notifications/read-all", { method: "POST" })
}

export async function listActivityLogsApi(options: { category?: string; query?: string; limit?: number } = {}) {
  const params = new URLSearchParams()
  if (options.category) params.set("category", options.category)
  if (options.query) params.set("query", options.query)
  if (options.limit) params.set("limit", String(options.limit))
  const suffix = params.toString() ? `?${params.toString()}` : ""
  const result = await apiRequest<{ activity: ApiActivityLog[] }>(`/api/activity-logs${suffix}`)
  return result.activity
}
