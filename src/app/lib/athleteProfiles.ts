import { dateKey } from "./tournamentCalendar";

export interface AthleteProfileDetails {
  name: string;
  birthdate: string;
  gender: string;
  phone: string;
  address: string;
  emergencyContact: string;
  weightKg: string;
  division: string;
}

export type AthleteBeltClaimStatus = "Pending coach verification" | "Verified" | "Needs correction";

export interface AthleteBeltClaim {
  rank: string;
  awardedOn: string;
  credentialName?: string;
  credentialType?: string;
  status: AthleteBeltClaimStatus;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface AthleteProfile extends AthleteProfileDetails {
  id: string;
  avatarDataUrl?: string;
  beltClaim?: AthleteBeltClaim;
}

export const athleteProfilePrefix = "tkd-athlete-profile:";
const profileKey = (email: string) => athleteProfilePrefix + email.trim().toLowerCase();

export function readAthleteProfile(email: string): AthleteProfile | undefined {
  try {
    const data = localStorage.getItem(profileKey(email));
    return data ? JSON.parse(data) as AthleteProfile : undefined;
  } catch {
    return undefined;
  }
}

export function athleteProfileDefaults(name: string): AthleteProfileDetails {
  return { name, birthdate: "", gender: "", phone: "", address: "", emergencyContact: "", weightKg: "", division: "" };
}

export function saveAthleteProfile(email: string, details: AthleteProfileDetails, rosterId?: string) {
  const existing = readAthleteProfile(email);
  const id = existing?.id ?? rosterId ?? `ATH-${crypto.randomUUID()}`;
  const profile = { ...existing, ...details, name: details.name.trim(), id };
  localStorage.setItem(profileKey(email), JSON.stringify(profile));
  return profile;
}

export function saveAthleteProfileAvatar(email: string, avatarDataUrl: string) {
  const existing = readAthleteProfile(email);
  if (!existing) throw new Error("Create the athlete profile before adding a profile picture.");
  const next = { ...existing, avatarDataUrl };
  localStorage.setItem(profileKey(email), JSON.stringify(next));
  return next;
}

export function removeAthleteProfileAvatar(email: string) {
  const existing = readAthleteProfile(email);
  if (!existing) throw new Error("Create the athlete profile before removing a profile picture.");
  const next = { ...existing };
  delete next.avatarDataUrl;
  localStorage.setItem(profileKey(email), JSON.stringify(next));
  return next;
}

export function saveAthleteBeltClaim(email: string, claim: Omit<AthleteBeltClaim, "submittedAt" | "status">) {
  const existing = readAthleteProfile(email);
  if (!existing) throw new Error("Create the athlete profile before declaring a belt rank.");
  const next: AthleteProfile = {
    ...existing,
    beltClaim: { ...claim, status: "Pending coach verification", submittedAt: new Date().toISOString() },
  };
  localStorage.setItem(profileKey(email), JSON.stringify(next));
  return next.beltClaim!;
}

export function reviewAthleteBeltClaim(email: string, coach: string, approved: boolean, notes = "") {
  const existing = readAthleteProfile(email);
  if (!existing?.beltClaim) throw new Error("No belt claim is available for this athlete.");
  const claim: AthleteBeltClaim = {
    ...existing.beltClaim,
    status: approved ? "Verified" : "Needs correction",
    reviewedBy: coach,
    reviewedAt: new Date().toISOString(),
    reviewNotes: notes.trim() || undefined,
  };
  localStorage.setItem(profileKey(email), JSON.stringify({ ...existing, beltClaim: claim }));
  return claim;
}

export function athleteAge(birthdate: string, onDate = dateKey(new Date())) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate) || birthdate > onDate) return undefined;
  const birth = new Date(`${birthdate}T00:00:00Z`);
  if (!Number.isFinite(birth.getTime()) || birth.toISOString().slice(0, 10) !== birthdate) return undefined;
  return Number(onDate.slice(0, 4)) - Number(birthdate.slice(0, 4)) -
    Number(onDate.slice(5) < birthdate.slice(5));
}
