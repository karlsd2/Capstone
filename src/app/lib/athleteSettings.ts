export type AthleteAccountPreferences = {
  joinRequests: boolean;
  competitionUpdates: boolean;
  beltUpdates: boolean;
  publicProfile: boolean;
  discoverable: boolean;
};

export const defaultAthletePreferences: AthleteAccountPreferences = {
  joinRequests: true, competitionUpdates: true, beltUpdates: true, publicProfile: true, discoverable: true,
};

export function readAthletePreferences(email: string): AthleteAccountPreferences {
  try {
    const saved = JSON.parse(localStorage.getItem(`tkd-region-v-athlete-settings:${email.trim().toLowerCase()}`) ?? "null");
    return saved ? { ...defaultAthletePreferences, ...saved } : defaultAthletePreferences;
  } catch {
    return defaultAthletePreferences;
  }
}
