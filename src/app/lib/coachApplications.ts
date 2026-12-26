import { coachingStaff, findTeam, mockTeams, type Designation } from "./teams";
export type CoachApplicationStatus =
  | "Pending Verification"
  | "Under Review"
  | "Requires Correction"
  | "Approved"
  | "Rejected";

export interface UploadedDocument {
  name: string;
  size: number;
  type: string;
}

export interface VerificationHistory {
  status: CoachApplicationStatus;
  date: string;
  actor: string;
  remarks?: string;
}

export interface CoachApplication {
  id: string;
  reference: string;
  submittedAt: string;
  updatedAt: string;
  status: CoachApplicationStatus;
  fullName: string;
  email: string;
  contact: string;
  address: string;
  licenseNumber: string;
  issuingOrganization: string;
  expirationDate: string;
  experience: string;
  certificate: UploadedDocument;
  designation: Designation;
  teamType: "existing" | "new";
  teamName: string;
  teamLocation: string;
  affiliationDocument: UploadedDocument;
  administratorRemarks: string;
  history: VerificationHistory[];
  notification?: string;
}

export interface CoachVerificationActivity {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  status: "Success" | "Warning" | "Failed";
}

export const APPLICATIONS_KEY = "tkd-region-v-coach-applications";
const ACTIVITY_KEY = "tkd-region-v-coach-verification-activity";

export const verifiedAccounts = mockTeams.flatMap(team =>
  coachingStaff(team).map(coach => ({ ...coach, team: team.name }))
);

export function teamCoaches(applications: CoachApplication[]) {
  const coaches = new Map(verifiedAccounts.map(account => [account.email, account.name]));
  for (const app of [...applications].reverse()) {
    const email = app.email.trim().toLowerCase();
    if (app.status === "Approved") coaches.set(email, app.fullName);
    else coaches.delete(email);
  }
  return coaches;
}

export function isPendingCoach(app: CoachApplication) {
  return app.status !== "Approved" && app.status !== "Rejected";
}

// Files stay in this tab. Only the original document metadata goes into browser storage.
export const reviewFiles = new Map<string, { certificate?: File; affiliationDocument?: File }>();

export const seedApplications: CoachApplication[] = [
  {
    id: "coach-app-1001",
    reference: "CA-2026-1001",
    submittedAt: "May 22, 2026 · 10:14 AM",
    updatedAt: "May 22, 2026 · 10:14 AM",
    status: "Approved",
    fullName: "Marites Gonzales",
    email: "m.gonzales@tkdv.ph",
    contact: "+63 917 586 4312",
    address: "Naga City, Camarines Sur",
    licenseNumber: "NCC-2048",
    issuingOrganization: "Philippine Taekwondo Association",
    expirationDate: "2027-12-31",
    experience: "Eight years coaching regional Kyorugi athletes.",
    certificate: { name: "coaching-certificate.pdf", size: 842000, type: "application/pdf" },
    designation: "Head Coach",
    teamType: "existing",
    teamName: "Naga TKD Academy",
    teamLocation: "Naga City, Camarines Sur",
    affiliationDocument: { name: "team-endorsement.pdf", size: 424000, type: "application/pdf" },
    administratorRemarks: "",
    history: [
      { status: "Pending Verification", date: "May 22, 2026 · 10:14 AM", actor: "Applicant" },
      { status: "Approved", date: "May 22, 2026 · 10:14 AM", actor: "Elena Navarro" },
    ],
  },
  {
    id: "coach-app-1002",
    reference: "CA-2026-1002",
    submittedAt: "December 16, 2026 · 2:35 PM",
    updatedAt: "December 18, 2026 · 9:10 AM",
    status: "Under Review",
    fullName: "Celia Fernandez",
    email: "celia.fernandez@email.com",
    contact: "+63 918 440 1182",
    address: "Iriga City, Camarines Sur",
    licenseNumber: "NCC-1971",
    issuingOrganization: "Philippine Taekwondo Association",
    expirationDate: "2027-03-31",
    experience: "Five years coaching junior Poomsae competitors.",
    certificate: { name: "ncc-1971.pdf", size: 712000, type: "application/pdf" },
    designation: "Head Coach",
    teamType: "new",
    teamName: "Iriga Elite Taekwondo",
    teamLocation: "Iriga City, Camarines Sur",
    affiliationDocument: { name: "club-registration.pdf", size: 506000, type: "application/pdf" },
    administratorRemarks: "Credentials assigned for validation.",
    history: [
      { status: "Pending Verification", date: "December 16, 2026 · 2:35 PM", actor: "Applicant" },
      { status: "Under Review", date: "December 18, 2026 · 9:10 AM", actor: "Elena Navarro", remarks: "Credentials assigned for validation." },
    ],
  },
];

function readValue<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeValue<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The prototype remains usable in memory when storage is unavailable.
  }
}

export function readCoachApplications() {
  return readValue<CoachApplication[]>(APPLICATIONS_KEY, seedApplications).map(app => {
    const demoHeadCoach = seedApplications[0];
    if (app.id === demoHeadCoach.id && app.email === demoHeadCoach.email &&
      app.status === "Pending Verification" && app.history?.length === 1 &&
      app.updatedAt === demoHeadCoach.updatedAt) {
      return { ...app, designation: demoHeadCoach.designation, status: demoHeadCoach.status, history: demoHeadCoach.history };
    }
    if (app.designation) return app;
    // Older applications predate coaching designations.
    const team = findTeam(mockTeams, app.teamName);
    const isHead = app.teamType === "new" || team?.headCoach.email === app.email;
    return { ...app, designation: isHead ? "Head Coach" as const : "Assistant Coach" as const };
  });
}

export function saveCoachApplications(applications: CoachApplication[]) {
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(applications));
}

export function createCoachApplication(
  data: Omit<CoachApplication, "id" | "reference" | "submittedAt" | "updatedAt" | "status" | "administratorRemarks" | "history">,
) {
  const applications = readCoachApplications();
  const now = new Date();
  const timestamp = now.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const sequence = 1000 + applications.length + 1;
  const application: CoachApplication = {
    ...data,
    id: `coach-app-${Date.now()}-${sequence}`,
    reference: `CA-${now.getFullYear()}-${sequence}`,
    submittedAt: timestamp,
    updatedAt: timestamp,
    status: "Pending Verification",
    administratorRemarks: "",
    history: [{ status: "Pending Verification", date: timestamp, actor: "Applicant" }],
  };
  saveCoachApplications([application, ...applications]);
  addCoachActivity("Applicant", "Coach application submitted", application.reference, "Success");
  return application;
}

export function updateCoachApplication(application: CoachApplication) {
  const applications = readCoachApplications().map((item) =>
    item.id === application.id ? application : item,
  );
  saveCoachApplications(applications);
}

export function readCoachActivities() {
  return readValue<CoachVerificationActivity[]>(ACTIVITY_KEY, []);
}

export function addCoachActivity(
  actor: string,
  action: string,
  target: string,
  status: CoachVerificationActivity["status"],
) {
  const activity: CoachVerificationActivity = {
    id: `coach-activity-${Date.now()}-${Math.random()}`,
    actor,
    action,
    target,
    timestamp: new Date().toLocaleString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
    status,
  };
  writeValue(ACTIVITY_KEY, [activity, ...readCoachActivities()]);
}
