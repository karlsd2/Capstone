import { useId, useState } from "react";
import { Lock, Mail, User, Phone, ChevronLeft, Eye, EyeOff } from "lucide-react";


import { athleteAge, athleteProfileDefaults, saveAthleteBeltClaim, saveAthleteProfile } from "../lib/athleteProfiles";
import { dateKey } from "../lib/tournamentCalendar";

import { storePassword, resolveAccount, type AuthUser } from "../lib/mockAuth";
import { apiErrorMessage, registerAthleteWithApi } from "../lib/apiAuth";
import { beltRankOptions } from "../lib/beltRanks";
import { LegalLinks, RegistrationAgreement } from "./Legal";
import { UserGuide } from "./UserGuide";
import { Brand } from "./Brand";
import type { Team } from "../lib/teams";

const openDatePickerFromIcon = (event: React.MouseEvent<HTMLInputElement>) => {
  const input = event.currentTarget as HTMLInputElement & { showPicker?: () => void };
  const bounds = input.getBoundingClientRect();
  if (event.clientX - bounds.left <= 48) input.showPicker?.();
};

function InputField({
  label, type = "text", value, onChange, placeholder, required, icon: Icon,
  showToggle, onToggle, autoComplete,
}: {
  label: string; type?: string; value: string;
  onChange: (v: string) => void; placeholder?: string; required?: boolean;
  icon?: React.ElementType; showToggle?: boolean; onToggle?: () => void; autoComplete?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-zinc-800">{label}{required && <span aria-hidden="true" className="ml-0.5 text-red-700">*</span>}</label>
      <div className="relative">
        {Icon && <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />}
        <input
          id={id}
          autoComplete={autoComplete}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className={`w-full rounded-xl border border-zinc-300 bg-white py-3 text-sm text-zinc-900 placeholder-zinc-500 focus:border-red-600 focus:outline-red-600 ${Icon ? "pl-10" : "pl-4"} ${showToggle ? "pr-10" : "pr-4"}`}
        />
        {showToggle && onToggle && (
          <button type="button" aria-label={type === "password" ? `Show ${label.toLowerCase()}` : `Hide ${label.toLowerCase()}`}
            onClick={onToggle} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-600 hover:bg-zinc-100">
            {type === "password" ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

function RegisterForm({ teams, onSuccess, onSwitchToLogin, onBack }: {
  teams: Team[];
  onSuccess: (name: string, email: string, user: AuthUser) => void;
  onSwitchToLogin: () => void;
  onBack: () => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [beltRank, setBeltRank] = useState("");
  const [beltAwardedOn, setBeltAwardedOn] = useState("");
  const [beltCredential, setBeltCredential] = useState<File>();
  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showCPw, setShowCPw] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");

  const validateStep1 = () => {
    if (!firstName.trim() || !lastName.trim() || !dob || !gender) { setError("Please fill in all required fields."); return false; }
    if (athleteAge(dob) === undefined) { setError("Enter a valid date of birth."); return false; }
    setError(""); return true;
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateStep1()) setStep(2);
  };

  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !confirmPw) { setError("Please fill in all required fields."); return; }
    if (password !== confirmPw) { setError("Passwords do not match."); return; }
    if (password.trim().length < 8) { setError("Password must be at least 8 characters."); return; }
    if (!beltRank) { setError("Select your current belt rank or choose No formal rank yet."); return; }
    if (beltRank !== "No formal rank yet" && !beltAwardedOn) { setError("Add the date your current belt was awarded."); return; }
    if (beltRank !== "No formal rank yet" && !beltCredential) { setError("Upload supporting credentials for your declared belt rank."); return; }
    if (!agreed) { setError("Review the Privacy Policy and agree to the Terms and Conditions to continue."); return; }
    setError("");
    const fullName = [firstName, middleName, lastName].map(value => value.trim()).filter(Boolean).join(" ");
    const accountEmail = email.trim().toLowerCase();
    if (resolveAccount(accountEmail, teams)) {
      setError("An athlete account already uses this email. Sign in or use another email.");
      return;
    }
    try {
      setSaving(true);
      const authenticated = await registerAthleteWithApi({ email: accountEmail, password, fullName });
      await storePassword(accountEmail, password);
      saveAthleteProfile(accountEmail, { ...athleteProfileDefaults(fullName), birthdate: dob, gender, phone: phone.trim() });
      if (beltRank !== "No formal rank yet") {
        saveAthleteBeltClaim(accountEmail, {
          rank: beltRank, awardedOn: beltAwardedOn,
          credentialName: beltCredential?.name, credentialType: beltCredential?.type,
        });
      }
      onSuccess(fullName, accountEmail, authenticated);
    } catch (error) {
      setSaving(false);
      setError(apiErrorMessage(error));
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="mb-5"><Brand /></div>
      <div className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950">Create athlete account</h1>
          <UserGuide audience="registration" />
        </div>
        <p className="mt-2 text-sm text-zinc-600">Use fictional details and sample files only. After signing up, you can request to join a team.</p>
      </div>

      {/* Step indicator */}
      <ol aria-label="Account creation steps" className="mb-5 flex flex-wrap items-center gap-3">
        {[{ n: 1, label: "Personal Info" }, { n: 2, label: "Account Info" }].map(({ n, label }) => (
          <li key={n} aria-current={step === n ? "step" : undefined} className={`rounded-lg px-3 py-2 text-sm ${step === n ? "bg-red-100 font-semibold text-red-800" : "text-zinc-600"}`}>
            {n}. {label}
          </li>
        ))}
      </ol>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
        {error && (
          <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            <span className="w-1.5 h-1.5 bg-red-400 rounded-full shrink-0" />{error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleStep1Next} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField label="First Name" value={firstName} onChange={setFirstName} placeholder="First name" required icon={User} />
              <InputField label="Middle Name" value={middleName} onChange={setMiddleName} placeholder="Optional" />
            </div>
            <InputField label="Last Name" value={lastName} onChange={setLastName} placeholder="Last name" required icon={User} />
            <div>
              <label htmlFor="athlete-signup-birthdate" className="mb-1.5 block text-sm font-medium text-zinc-800">Date of birth <span aria-hidden="true" className="text-red-700">*</span></label>
              <div className="relative">
                <input id="athlete-signup-birthdate" type="date" max={dateKey(new Date())} autoComplete="bday" value={dob} onClick={openDatePickerFromIcon} onChange={(e) => setDob(e.target.value)} required
                  className="w-full rounded-xl border border-zinc-300 bg-white py-3 pl-4 pr-4 text-sm text-zinc-900 focus:border-red-600 focus:outline-red-600" />
              </div>
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-zinc-800">Gender <span aria-hidden="true" className="text-red-700">*</span></legend>
              <div className="flex gap-3">
                {["Male", "Female"].map((g) => (
                  <label key={g} className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 px-3 py-3 text-sm font-medium text-zinc-800 has-checked:border-red-600 has-checked:bg-red-50">
                    <input type="radio" name="athlete-gender" value={g} checked={gender === g} onChange={() => setGender(g)} required className="accent-red-700" />
                    {g}
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl transition-colors mt-2">
              Continue to account details
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit}><fieldset disabled={saving} className="space-y-4">
            <InputField label="Email Address" type="email" value={email} onChange={setEmail} placeholder="your.email@example.com" required icon={Mail} />
            <InputField label="Mobile number (optional)" type="tel" autoComplete="tel" value={phone} onChange={setPhone} placeholder="+63 9XX XXX XXXX" icon={Phone} />
            <div className="border-t border-zinc-100 pt-4">
              <h2 className="text-sm font-semibold text-zinc-900">Existing belt rank</h2>
              <p className="mt-1 text-xs text-zinc-600">Declare the rank you already hold. Your coach will verify it after accepting your team request.</p>
              <label className="mt-3 block text-sm font-medium text-zinc-800">Current belt rank <span aria-hidden="true" className="ml-0.5 text-red-700">*</span>
                <select value={beltRank} onChange={event => setBeltRank(event.target.value)} required
                  className="mt-1.5 block w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 focus:border-red-600 focus:outline-red-600">
                  <option value="">Select your current rank</option>
                  {['No formal rank yet', ...beltRankOptions.map(option => option.label), 'Other certified rank'].map(rank => <option key={rank}>{rank}</option>)}
                </select>
              </label>
              {beltRank && beltRank !== "No formal rank yet" && <>
                <label className="mt-3 block text-sm font-medium text-zinc-800">Date current belt was awarded <span aria-hidden="true" className="ml-0.5 text-red-700">*</span>
                  <input type="date" max={dateKey(new Date())} value={beltAwardedOn} onClick={openDatePickerFromIcon} onChange={event => setBeltAwardedOn(event.target.value)} required
                    className="mt-1.5 block w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 focus:border-red-600 focus:outline-red-600" />
                </label>
                <label className="mt-3 block text-sm font-medium text-zinc-800">Supporting credential <span aria-hidden="true" className="ml-0.5 text-red-700">*</span>
                  <input type="file" accept="image/*,.pdf" onChange={event => setBeltCredential(event.target.files?.[0])} required
                    className="mt-1.5 block w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm text-zinc-700 file:mr-3 file:rounded-lg file:border-0 file:bg-red-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-red-800" />
                </label>
                <p className="mt-2 text-xs text-zinc-500">The preview stores the file name and type for the coach review screen.</p>
              </>}
            </div>
            <InputField label="Password" type={showPw ? "text" : "password"} autoComplete="new-password" value={password} onChange={setPassword} placeholder="Min. 8 characters" required icon={Lock} showToggle onToggle={() => setShowPw(!showPw)} />
            <InputField label="Confirm password" type={showCPw ? "text" : "password"} autoComplete="new-password" value={confirmPw} onChange={setConfirmPw} required icon={Lock} showToggle onToggle={() => setShowCPw(!showCPw)} />
            <p className="text-xs text-zinc-600">Use a sample password for this browser-only account preview.</p>
            <RegistrationAgreement checked={agreed} onChange={setAgreed} />
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => { setStep(1); setError(""); }}
                className="flex-1 rounded-xl border border-zinc-300 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
                Edit personal info
              </button>
              <button type="submit" className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl transition-colors">
                {saving ? "Creating account…" : "Create account"}
              </button>
            </div>
          </fieldset></form>
        )}
      </div>

      <div className="mt-5 text-center space-y-3">
        <p className="text-zinc-500 text-sm">
          Already have an account?{" "}
          <button disabled={saving} onClick={onSwitchToLogin} className="font-semibold text-red-700 hover:underline">Sign in</button>
        </p>
        <button disabled={saving} onClick={onBack} className="mx-auto flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-950">
          <ChevronLeft className="w-4 h-4" />Back to Public Website
        </button>
        {step === 1 && <LegalLinks />}
      </div>
    </div>
  );
}

export function AthleteAuth({ teams, onLogin, onSignIn, onBack }: {
  teams: Team[];
  onLogin: (user: AuthUser) => void; onSignIn: () => void; onBack: () => void;
}) {
  return <main className="athlete-auth flex min-h-dvh items-center bg-zinc-50 px-4 py-8">
    <RegisterForm teams={teams} onSuccess={(_, __, user) => onLogin(user)} onSwitchToLogin={onSignIn} onBack={onBack} />
  </main>;
}
