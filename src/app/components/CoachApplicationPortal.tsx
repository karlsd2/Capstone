import { assignmentError, findTeam, type Designation, type Team } from "../lib/teams";
import { Paginated } from "./Paginated";
import { DesignationSelect } from "./CoachingStaff";
import { LegalLinks, RegistrationAgreement } from "./Legal";
import { UserGuide } from "./UserGuide";
import { matchesPassword, resolveAccount, storePassword } from "../lib/mockAuth";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle,
  ChevronRight,
  Clock3,
  Eye,
  EyeOff,
  FileCheck,
  FileUp,
  Search,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import {
  addCoachActivity,
  createCoachApplication,
  readCoachApplications,
  updateCoachApplication,
  reviewFiles,
  teamCoaches,
  type CoachApplication,
  type UploadedDocument,
} from "../lib/coachApplications";
import { apiErrorMessage } from "../lib/apiAuth";
import { createCoachApplicationApi, getCoachApplicationStatusApi, resubmitCoachApplicationApi } from "../lib/apiCoach";

type PortalMode = "apply" | "status";
type Draft = {
  fullName: string;
  email: string;
  contact: string;
  address: string;
  licenseNumber: string;
  issuingOrganization: string;
  expirationDate: string;
  experience: string;
  certificate: UploadedDocument | null;
  designation: Designation;
  teamType: "existing" | "new";
  teamName: string;
  teamLocation: string;
  affiliationDocument: UploadedDocument | null;
  password: string;
  confirmPassword: string;
  terms: boolean;
};

const emptyDraft: Draft = {
  fullName: "",
  email: "",
  contact: "",
  address: "",
  licenseNumber: "",
  issuingOrganization: "",
  expirationDate: "",
  experience: "",
  certificate: null,
  designation: "Assistant Coach",
  teamType: "existing",
  teamName: "",
  teamLocation: "",
  affiliationDocument: null,
  password: "",
  confirmPassword: "",
  terms: false,
};

const steps = ["Personal", "Credentials", "Team", "Account", "Review"];
function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-semibold text-zinc-700">
      {label}{required && <span className="ml-0.5 text-red-600">*</span>}
      <input
        required={required}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 font-normal text-zinc-800 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
      />
    </label>
  );
}

function DocumentField({
  label,
  document,
  onChange,
}: {
  label: string;
  document: UploadedDocument | null;
  onChange: (file: File) => void;
}) {
  const [fileError, setFileError] = useState("");
  return (
    <div>
      <p className="text-sm font-semibold text-zinc-700">{label}<span className="ml-0.5 text-red-600">*</span></p>
      <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4 transition focus-within:ring-2 focus-within:ring-green-600 hover:border-green-400 hover:bg-green-50/40">
        <span className="flex size-10 items-center justify-center rounded-lg bg-white text-green-700 shadow-sm"><FileUp className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-zinc-700">{document ? "Replace document" : "Choose document"}</span>
          <span className="block text-xs text-zinc-400">PDF, JPG, or PNG · up to 5 MB</span>
        </span>
        <input
          type="file"
          aria-label={label}
          accept=".pdf,.jpg,.jpeg,.png"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            event.target.value = "";
            if (!/\.(pdf|jpe?g|png)$/i.test(file.name) || !file.size || file.size > 5 * 1024 * 1024) {
              setFileError("Choose a nonempty PDF, JPG or PNG up to 5 MB.");
              return;
            }
            setFileError("");
            onChange(file);
          }}
        />
      </label>
      {fileError && <p role="alert" className="mt-2 text-sm text-red-700">{fileError}</p>}
      {document && (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <FileCheck className="size-4" />
          <span className="min-w-0 flex-1 truncate">{document.name}</span>
          <span>{Math.max(1, Math.round(document.size / 1024))} KB</span>
        </div>
      )}
    </div>
  );
}

function StatusPanel({
  application,
  onEdit,
}: {
  application: CoachApplication;
  onEdit: () => void;
}) {
  const statusStyles: Record<CoachApplication["status"], string> = {
    "Pending Verification": "border-amber-200 bg-amber-50 text-amber-800",
    "Under Review": "border-blue-200 bg-blue-50 text-blue-800",
    "Requires Correction": "border-orange-200 bg-orange-50 text-orange-800",
    Approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
    Rejected: "border-red-200 bg-red-50 text-red-800",
  };
  return (
    <div className="space-y-6">
      <div role="status" className={`flex gap-3 rounded-xl border p-4 text-sm ${statusStyles[application.status]}`}>
        {application.status === "Approved" ? <CheckCircle className="size-5 shrink-0" /> : <FileCheck className="size-5 shrink-0" />}
        <p>{application.notification || (application.status === "Pending Verification"
          ? "Application submitted. Keep your reference number to check the decision."
          : "A tournament official is reviewing your application.")}</p>
      </div>
      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 p-5 sm:flex sm:items-center sm:justify-between">
          <div><p className="text-xs font-bold uppercase tracking-widest text-zinc-400">Application reference</p><h2 className="mt-1 text-xl font-bold text-zinc-950">{application.reference}</h2></div>
          <span className={`mt-3 inline-flex rounded-full border px-3 py-1 text-xs font-bold sm:mt-0 ${statusStyles[application.status]}`}>{application.status}</span>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          {[
            ["Applicant", application.fullName],
            ["Email", application.email],
            ["Submitted", application.submittedAt],
            ["Team affiliation", application.teamName],
            ["Requested designation", application.designation],
          ].map(([label, value]) => <div key={label}><p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{label}</p><p className="mt-1 text-sm font-medium text-zinc-800">{value}</p></div>)}
        </div>
        {application.administratorRemarks && (
          <div className="border-t border-zinc-100 bg-zinc-50 p-5"><p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Official remarks</p><p className="mt-2 text-sm leading-relaxed text-zinc-700">{application.administratorRemarks}</p></div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h3 className="font-bold text-zinc-900">Application progress</h3>
        <div className="mt-5 space-y-0">
          <Paginated count={application.history.length} filters={[application.id]}>{(start, end) =>
            application.history.slice(start, end).map((entry, index) => (
            <div key={`${entry.date}-${index}`} className="flex gap-3">
              <div className="flex flex-col items-center"><span className="flex size-8 items-center justify-center rounded-full bg-green-100 text-green-700"><Check className="size-4" /></span>{start + index < end - 1 && <span className="h-12 w-px bg-zinc-200" />}</div>
              <div className="pb-5"><p className="text-sm font-semibold text-zinc-800">{entry.status}</p><p className="text-xs text-zinc-400">{entry.date} · {entry.actor}</p>{entry.remarks && <p className="mt-1 text-xs text-zinc-600">{entry.remarks}</p>}</div>
            </div>
          ))}</Paginated>
        </div>
      </section>

      {application.status === "Requires Correction" && (
        <button onClick={onEdit} className="w-full rounded-xl bg-green-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-green-800">
          Edit and resubmit application
        </button>
      )}
      {application.status === "Approved" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex gap-3"><UserRoundCheck className="size-6 text-emerald-700" /><div><h3 className="font-bold text-emerald-900">Coach account activated</h3><p className="mt-1 text-sm text-emerald-800">Sign in from the main portal using your approved email to access the Coach dashboard.</p></div></div>
        </div>
      )}
    </div>
  );
}

export function CoachApplicationPortal({
  initialApplication,
  initialMode,
  existingTeams,
  onLogin,
  onBack,
}: {
  initialMode: PortalMode;
  initialApplication?: CoachApplication;
  existingTeams: Team[];
  onLogin: () => void;
  onBack: () => void;
}) {
  const [mode, setMode] = useState<PortalMode>(initialMode);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [lookup, setLookup] = useState("");
  const [lookupPassword, setLookupPassword] = useState("");
  const [application, setApplication] = useState<CoachApplication | null>(initialApplication ?? null);
  useEffect(() => {
    if (!application || mode !== "status") return;
    function refresh(event: StorageEvent) {
      if (!event.key || event.key === "tkd-region-v-coach-applications") {
        setApplication(readCoachApplications().find(item => item.id === application?.id) ?? null);
      }
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [application?.id, mode]);
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState<{ certificate?: File; affiliationDocument?: File }>({});

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step, mode, application]);

  function attach(key: "certificate" | "affiliationDocument", file: File) {
    setFiles(previous => ({ ...previous, [key]: file }));
    update(key, { name: file.name, size: file.size, type: file.type });
  }

  function resetDraft() {
    setError("");
    setDraft(emptyDraft);
    setFiles({});
    setEditingId(null);
    setShowPassword(false);
    setLookup("");
    setLookupPassword("");
    setStep(1);
  }

  function emailError() {
    const email = draft.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
    const records = readCoachApplications();
    if (editingId && records.find(item => item.id === editingId)?.email.trim().toLowerCase() !== email)
      return "Use the original account email when correcting an application.";
    if (teamCoaches(records).has(email) || records.some(item =>
      item.id !== editingId && item.email.toLowerCase() === email && item.status !== "Rejected"
    )) return "This email already has a coach account or application. Check its status.";
    return "";
  }

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const selectedTeam = findTeam(existingTeams, draft.teamName);
  const designationError = selectedTeam
    ? assignmentError(selectedTeam, draft.designation, draft.email)
    : "";

  const validate = () => {
    if (step === 3 && designationError) return designationError;
    if (step === 3 && draft.teamType === "new" && draft.designation !== "Head Coach") return "A new team must be proposed by a Head Coach. Assistant Coaches must apply to an existing team.";
    if (step === 1 && (!draft.fullName.trim() || !draft.email.trim() || !draft.contact.trim() || !draft.address.trim())) return "Complete all required personal information.";
    if (step === 1) return emailError();
    if (step === 2 && (!draft.licenseNumber.trim() || !draft.issuingOrganization.trim() || !draft.experience.trim() || !draft.certificate)) return "Complete the coaching credentials and attach the certificate.";
    if (step === 3 && (!draft.teamName.trim() || !draft.teamLocation.trim() || !draft.affiliationDocument)) return "Complete the team affiliation and attach supporting documentation.";
    if (step === 3) {
      const name = draft.teamName.trim().replace(/\s+/g, " ");
      const exists = !!selectedTeam;
      if (draft.teamType === "new" && exists) return "This team already exists. Select it from the existing teams.";
      if (draft.teamType === "existing" && !exists) return "Select a registered team.";
      if (name.length > 100) return "Team names can have up to 100 characters.";
      update("teamName", name);
    }
    if (step === 4) {
      if (draft.password.length < 8) return "Password must contain at least 8 characters.";
      if (draft.password !== draft.confirmPassword) return "Passwords do not match.";
      if (!draft.terms) return "Review the Privacy Policy and agree to the Terms and Conditions and credential verification to continue.";
    }
    return "";
  };

  const next = () => {
    const message = validate();
    if (message) { setError(message); return; }
    setError("");
    setStep((current) => Math.min(5, current + 1));
  };

  const submit = async () => {
    if (saving) return;
    if (designationError) { setStep(3); return; }
    const message = emailError();
    if (message) { setError(message); setStep(1); return; }
    const payload = {
      fullName: draft.fullName.trim(),
      email: draft.email.trim().toLowerCase(),
      contact: draft.contact,
      address: draft.address,
      licenseNumber: draft.licenseNumber,
      issuingOrganization: draft.issuingOrganization,
      expirationDate: draft.expirationDate,
      experience: draft.experience,
      certificate: draft.certificate!,
      designation: draft.designation,
      teamType: draft.teamType,
      teamName: draft.teamName,
      teamLocation: draft.teamLocation,
      affiliationDocument: draft.affiliationDocument!,
    };
    setSaving(true);
    if (!editingId) {
      try {
        const remote = await createCoachApplicationApi({ ...payload, password: draft.password });
        reviewFiles.set(remote.id, files);
        setApplication(remote);
        resetDraft();
        setMode("status");
      } catch (error) {
        setError(apiErrorMessage(error));
      } finally {
        setSaving(false);
      }
      return;
    }
    try {
      const account = resolveAccount(payload.email, existingTeams)
      if (account?.blocked) {
        setError("This account has no active access. Contact a system administrator.")
        setStep(4)
        return
      }
      if (account) {
        if (!await matchesPassword(payload.email, draft.password)) {
          setError("This email already has an account. Enter its current password.");
          setStep(4);
          return;
        }
      } else {
        await storePassword(payload.email, draft.password);
      }
    } catch {
      setError("Could not save account credentials. Check browser storage and try again.");
      return;
    } finally {
      setSaving(false);
    }
    let saved: CoachApplication;
    if (editingId) {
      const previous = application?.id === editingId ? application : readCoachApplications().find((item) => item.id === editingId);
      if (!previous || previous.status !== "Requires Correction") {
        setError("The application status changed. Check its status before resubmitting.");
        return;
      }
      if (!previous.id.startsWith("coach-app-")) {
        setSaving(true);
        try {
          saved = await resubmitCoachApplicationApi(previous.id, { ...payload, password: draft.password });
        } catch (error) {
          setError(apiErrorMessage(error));
          return;
        } finally {
          setSaving(false);
        }
        reviewFiles.set(saved.id, files);
        setApplication(saved);
        resetDraft();
        setMode("status");
        return;
      }
      const timestamp = new Date().toLocaleString("en-PH");
      saved = {
        ...previous,
        ...payload,
        status: "Pending Verification",
        updatedAt: timestamp,
        administratorRemarks: "",
        notification: "Your corrected application was resubmitted and is awaiting verification.",
        history: [...previous.history, { status: "Pending Verification", date: timestamp, actor: "Applicant", remarks: "Corrected documents resubmitted." }],
      };
      try {
        updateCoachApplication(saved);
      } catch {
        setError("Could not save corrections. Check browser storage and try again.");
        return;
      }
      addCoachActivity(saved.fullName, "Coach application resubmitted", saved.reference, "Success");
    } else {
      try {
        saved = createCoachApplication(payload);
      } catch {
        setError("Could not save the application. Check browser storage and try again.");
        return;
      }
    }
    reviewFiles.set(saved.id, files);
    setApplication(saved);
    resetDraft();
    setMode("status");
  };

  const findApplication = async () => {
    const query = lookup.trim().toLowerCase();
    const found = readCoachApplications().find(
      (item) => item.reference.toLowerCase() === query || item.email.toLowerCase() === query,
    );
    try {
      const reference = found?.reference ?? lookup.trim().toUpperCase();
      const email = found?.email ?? lookup.trim().toLowerCase();
      const remote = await getCoachApplicationStatusApi({ reference, email, password: lookupPassword });
      setLookupPassword("");
      setError("");
      setApplication(remote);
      return;
    } catch {
      if (!found || resolveAccount(found.email, existingTeams)?.blocked || !await matchesPassword(found.email, lookupPassword)) {
        setError("Check your reference or email and application password.");
        return;
      }
    }
    setLookupPassword("");
    setError("");
    setApplication(found);
  };

  const editApplication = () => {
    if (!application) return;
    setShowPassword(false);
    setDraft({
      ...application,
      password: "",
      confirmPassword: "",
      terms: false,
    });
    setFiles(reviewFiles.get(application.id) ?? {});
    setEditingId(application.id);
    setStep(1);
    setMode("apply");
  };

  return (
    <div className="coach-application min-h-[calc(100vh-104px)] bg-[#f7f5f0] [overflow-wrap:anywhere]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-500 hover:text-zinc-900"><ArrowLeft className="size-4" />Back to public portal</button>
          <UserGuide audience="application" />
        </div>
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-xs font-bold uppercase tracking-widest text-green-700">Verified coach access</p><h1 className="mt-1 text-3xl font-black tracking-tight text-zinc-950">{mode === "apply" ? "Coach Application" : "Application Status"}</h1><p className="mt-2 max-w-2xl text-sm text-zinc-500">{mode === "apply" ? "Coach accounts require review by a tournament official before access is activated." : "Track verification progress without accessing restricted Coach features."}</p></div>
          <button onClick={() => { setApplication(null); setError(""); setMode(mode === "apply" ? "status" : "apply"); }} className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700">{mode === "apply" ? "Check application status" : draft.fullName ? "Resume application" : "Start new application"}</button>
        </div>

        {mode === "status" ? (
          application ? (
            <div className="space-y-4">
              <StatusPanel application={application} onEdit={editApplication} />
              <button onClick={onLogin} className="mr-5 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white">Go to sign in</button>
              <button className="text-sm font-semibold text-green-800 hover:underline" onClick={() => { setLookup(""); setApplication(null); }}>Check another application</button>
            </div>
          ) : (
            <section className="mx-auto max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <span className="flex size-12 items-center justify-center rounded-xl bg-green-50 text-green-700"><Search className="size-5" /></span>
              <h2 className="mt-5 text-xl font-bold text-zinc-900">Find your application</h2>
              <p className="mt-1 text-sm text-zinc-500">Enter your reference number or email and the password you used to apply.</p>
              {error && <div className="mt-4 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="size-4 shrink-0" />{error}</div>}
              <input aria-label="Application reference or email" value={lookup} onChange={(event) => setLookup(event.target.value)} onKeyDown={(event) => event.key === "Enter" && findApplication()} placeholder="CA-2026-1001 or email@example.com" className="mt-5 w-full rounded-xl border border-zinc-200 px-3 py-3 text-sm outline-none focus:border-green-500" />
              <input aria-label="Application password" autoComplete="current-password" type="password" value={lookupPassword}
                onChange={event => setLookupPassword(event.target.value)} onKeyDown={event => event.key === "Enter" && findApplication()}
                placeholder="Application password" className="mt-3 w-full rounded-xl border border-zinc-200 px-3 py-3 text-sm outline-none focus:border-green-500" />
              <button onClick={findApplication} className="mt-3 w-full rounded-xl bg-green-700 px-4 py-3 text-sm font-bold text-white hover:bg-green-800">Check status</button>
            </section>
          )
        ) : (
          <div>
            <div aria-live="polite" className="mb-4 text-sm font-semibold text-green-800 md:hidden">
              Step {step} of {steps.length} &middot; {steps[step - 1]}
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {steps.map((name, index) => <span key={name} className={index < step ? "h-1 flex-1 rounded bg-green-700" : "h-1 flex-1 rounded bg-zinc-200"} />)}
              </div>
            </div>
            <div className="mb-6 hidden md:block">
              <div className="flex min-w-[660px] items-center">
                {steps.map((label, index) => {
                  const number = index + 1;
                  return <div key={label} className="flex flex-1 items-center last:flex-none"><button aria-label={label} disabled={number >= step} onClick={() => { setStep(number); setError(""); }} className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${step >= number ? "bg-green-700 text-white" : "bg-zinc-200 text-zinc-500"}`}>{step > number ? <Check className="size-4" /> : number}</button><span className={`ml-2 text-xs font-semibold ${step >= number ? "text-zinc-800" : "text-zinc-400"}`}>{label}</span>{number < 5 && <span className={`mx-3 h-px flex-1 ${step > number ? "bg-green-600" : "bg-zinc-200"}`} />}</div>;
                })}
              </div>
            </div>

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7">
              {error && <div role="alert" className="mb-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="size-4 shrink-0" />{error}</div>}
              {step === 1 && <div><h2 className="text-xl font-bold text-zinc-900">Personal Information</h2><p className="mt-1 text-sm text-zinc-600">Use fictional details, a sample password and sample documents only.</p><div className="mt-6 grid gap-4 sm:grid-cols-2"><Field label="Full name" value={draft.fullName} onChange={(value) => update("fullName", value)} /><Field label="Email address" type="email" value={draft.email} onChange={(value) => update("email", value)} /><Field label="Contact number" value={draft.contact} onChange={(value) => update("contact", value)} /><Field label="Address" value={draft.address} onChange={(value) => update("address", value)} /></div></div>}
              {step === 2 && <div><h2 className="text-xl font-bold text-zinc-900">Coaching Credentials</h2><p className="mt-1 text-sm text-zinc-500">Provide current credentials for review by a tournament official.</p><div className="mt-6 grid gap-4 sm:grid-cols-2"><Field label="Certification or license number" value={draft.licenseNumber} onChange={(value) => update("licenseNumber", value)} /><Field label="Issuing organization" value={draft.issuingOrganization} onChange={(value) => update("issuingOrganization", value)} /><Field label="Certificate expiration" type="date" value={draft.expirationDate} onChange={(value) => update("expirationDate", value)} required={false} /><Field label="Coaching experience" value={draft.experience} onChange={(value) => update("experience", value)} placeholder="Years, disciplines, and competition level" /><div className="sm:col-span-2"><DocumentField label="Coaching certificate" document={draft.certificate} onChange={file => attach("certificate", file)} /></div></div></div>}
              {step === 3 && (
                <div>
                  <h2 className="text-xl font-bold text-zinc-900">Team Affiliation</h2>
                  <p className="mt-1 text-sm text-zinc-500">Each team has one Head Coach and can have multiple Assistant Coaches.</p>
                  <div className="mt-6 flex gap-2">
                    {(["existing", "new"] as const).map(type => (
                      <button key={type} aria-pressed={draft.teamType === type} onClick={() => {
                        if (type === draft.teamType) return;
                        setDraft(current => ({
                          ...current, teamType: type, teamName: "", teamLocation: "", affiliationDocument: null,
                          designation: type === "new" ? "Head Coach" : "Assistant Coach",
                        }));
                        setFiles(current => ({ certificate: current.certificate }));
                        setError("");
                      }} className={`flex-1 rounded-xl border px-4 py-3 text-sm font-semibold ${draft.teamType === type ? "border-green-600 bg-green-50 text-green-800" : "border-zinc-200 text-zinc-500"}`}>
                        {type === "existing" ? "Select existing team" : "Propose new team"}
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {draft.teamType === "existing" ? (
                      <label className="block text-sm font-semibold text-zinc-700">Team or club<span className="ml-0.5 text-red-600">*</span>
                        <select value={draft.teamName} onChange={event => {
                          const team = findTeam(existingTeams, event.target.value);
                          setDraft(current => ({ ...current, teamName: team?.name ?? "", teamLocation: team?.location ?? "" }));
                          setError("");
                        }} className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 font-normal">
                          <option value="">Select a team</option>
                          {existingTeams.map(team => <option key={team.id}>{team.name}</option>)}
                        </select>
                        {selectedTeam && <span className="mt-2 block text-xs font-normal text-zinc-600">Head Coach · {selectedTeam.headCoach.name}</span>}
                      </label>
                    ) : <Field label="Proposed team name" value={draft.teamName} onChange={value => update("teamName", value)} />}
                    {draft.teamType === "new" ? (
                      <label className="block text-sm font-semibold text-zinc-700">Coaching designation
                        <div className="mt-2 rounded-xl border border-green-200 bg-green-50 px-3 py-2.5 font-normal text-green-900">Head Coach</div>
                        <span className="mt-2 block text-xs font-normal text-zinc-600">Only a Head Coach can propose and create a new team.</span>
                      </label>
                    ) : (
                      <DesignationSelect value={draft.designation} onChange={role => { update("designation", role); setError(""); }} error={designationError} />
                    )}
                    {draft.teamType === "existing" && draft.designation === "Assistant Coach" && (
                      <p className="text-sm text-green-800 sm:col-span-2">Select the team you want to join. An official reviews the application and adds you after approval.</p>
                    )}
                    <Field label="Team location" value={draft.teamLocation} onChange={value => update("teamLocation", value)} />
                    <div className="sm:col-span-2">
                      <DocumentField label="Affiliation document" document={draft.affiliationDocument} onChange={file => attach("affiliationDocument", file)} />
                    </div>
                  </div>
                </div>
              )}
              {step === 4 && <div>
                <h2 className="text-xl font-bold text-zinc-900">Account Credentials</h2>
                <p className="mt-1 text-sm text-zinc-500">Your account remains restricted until the application is approved.</p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-zinc-700">Password<span className="ml-0.5 text-red-600">*</span>
                    <div className="relative mt-2">
                      <input type={showPassword ? "text" : "password"} value={draft.password} onChange={event => update("password", event.target.value)}
                        className="w-full rounded-xl border border-zinc-200 px-3 py-2.5 pr-10 font-normal outline-none focus:border-green-500" />
                      <button onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400">
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </label>
                  <Field label="Confirm password" type={showPassword ? "text" : "password"} value={draft.confirmPassword} onChange={value => update("confirmPassword", value)} />
                  <div className="sm:col-span-2">
                    <RegistrationAgreement coach checked={draft.terms} onChange={checked => update("terms", checked)} />
                  </div>
                </div>
              </div>}
              {step === 5 && <div><h2 className="text-xl font-bold text-zinc-900">Review and Submit</h2><p className="mt-1 text-sm text-zinc-500">Confirm your information before sending it for verification.</p><div className="mt-6 grid gap-4 md:grid-cols-2">{[
                ["Personal information", [["Name", draft.fullName], ["Email", draft.email], ["Contact", draft.contact], ["Address", draft.address]], 1],
                ["Coaching credentials", [["License", draft.licenseNumber], ["Issued by", draft.issuingOrganization], ["Experience", draft.experience], ["Expires", draft.expirationDate || "Not specified"], ["Certificate", draft.certificate?.name ?? "—"]], 2],
                ["Team affiliation", [["Coaching designation", draft.designation], ["Team", draft.teamName], ["Location", draft.teamLocation], ["Affiliation", draft.teamType === "existing" ? "Existing team" : "Proposed new team"], ["Document", draft.affiliationDocument?.name ?? "—"]], 3],
              ].map(([title, rows, target]) => <div key={title as string} className="rounded-xl border border-zinc-100 bg-zinc-50 p-4"><div className="flex items-center justify-between"><h3 className="font-bold text-zinc-800">{title as string}</h3><button onClick={() => setStep(target as number)} className="text-xs font-semibold text-green-700">Edit</button></div><div className="mt-3 space-y-2">{(rows as string[][]).map(([label, value]) => <div key={label} className="flex justify-between gap-4 text-xs"><span className="text-zinc-400">{label}</span><span className="text-right font-medium text-zinc-700">{value}</span></div>)}</div></div>)}</div><div className="mt-5 flex gap-3 rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800"><Clock3 className="size-5 shrink-0" /><p>Submission creates a <strong>Pending Verification</strong> application. Coach access is not activated until a reviewer approves it.</p></div></div>}
              <div className="mt-7 flex flex-wrap gap-2 items-center justify-between border-t border-zinc-100 pt-5">
                <button disabled={step === 1} onClick={() => { setStep((current) => current - 1); setError(""); }} className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-600 disabled:opacity-40">Back</button>
                {step < 5 ? <button disabled={step === 3 && !!designationError} onClick={next} className="disabled:opacity-50 inline-flex items-center gap-2 rounded-xl bg-green-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-green-800">Continue <ChevronRight className="size-4" /></button> : <button onClick={submit} className="inline-flex items-center gap-2 rounded-xl bg-green-700 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"><ShieldCheck className="size-4" />Submit application</button>}
              </div>
            </section>
          </div>
        )}
        {(mode === "status" || step !== 4) && <div className="mt-6"><LegalLinks /></div>}
      </div>
    </div>
  );
}
