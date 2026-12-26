export interface OfficialProfileRecord {
  avatarDataUrl?: string;
}

export const officialProfilePrefix = "tkd-official-profile:";
const officialProfileKey = (email: string) => officialProfilePrefix + email.trim().toLowerCase();

export function readOfficialProfile(email: string): OfficialProfileRecord | undefined {
  try {
    const data = localStorage.getItem(officialProfileKey(email));
    return data ? JSON.parse(data) as OfficialProfileRecord : undefined;
  } catch {
    return undefined;
  }
}

export function saveOfficialProfileAvatar(email: string, avatarDataUrl: string) {
  const next = { ...(readOfficialProfile(email) ?? {}), avatarDataUrl };
  localStorage.setItem(officialProfileKey(email), JSON.stringify(next));
  return next;
}

export function removeOfficialProfileAvatar(email: string) {
  const next = { ...(readOfficialProfile(email) ?? {}) };
  delete next.avatarDataUrl;
  localStorage.setItem(officialProfileKey(email), JSON.stringify(next));
  return next;
}
