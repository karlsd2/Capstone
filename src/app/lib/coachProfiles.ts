export interface CoachProfileRecord {
  avatarDataUrl?: string;
}

export const coachProfilePrefix = "tkd-coach-profile:";
const coachProfileKey = (email: string) => coachProfilePrefix + email.trim().toLowerCase();

export function readCoachProfile(email: string): CoachProfileRecord | undefined {
  try {
    const data = localStorage.getItem(coachProfileKey(email));
    return data ? JSON.parse(data) as CoachProfileRecord : undefined;
  } catch {
    return undefined;
  }
}

export function saveCoachProfileAvatar(email: string, avatarDataUrl: string) {
  const next = { ...(readCoachProfile(email) ?? {}), avatarDataUrl };
  localStorage.setItem(coachProfileKey(email), JSON.stringify(next));
  return next;
}

export function removeCoachProfileAvatar(email: string) {
  const next = { ...(readCoachProfile(email) ?? {}) };
  delete next.avatarDataUrl;
  localStorage.setItem(coachProfileKey(email), JSON.stringify(next));
  return next;
}
