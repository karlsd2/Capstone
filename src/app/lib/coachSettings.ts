export type CoachSettings = {
  joinRequests: boolean;
  scheduleUpdates: boolean;
  registrationUpdates: boolean;
  announcements: boolean;
  showTeamProfile: boolean;
  showRoster: boolean;
  discoverable: boolean;
  defaultView: "dashboard" | "notifications";
};

export const defaultCoachSettings: CoachSettings = {
  joinRequests: true, scheduleUpdates: true, registrationUpdates: true, announcements: true,
  showTeamProfile: true, showRoster: true, discoverable: true, defaultView: "dashboard",
};

export function readCoachSettings(email: string): CoachSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(`tkd-region-v-coach-settings:${email}`) ?? "null");
    return saved ? { ...defaultCoachSettings, ...saved } : defaultCoachSettings;
  } catch {
    return defaultCoachSettings;
  }
}
