import { useState, type FormEvent } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Logo } from "./Brand"
import { demoPassword, examples, labels, resolveAccount, storePassword, type AuthUser, type UserRole } from "../lib/mockAuth"
import { apiErrorMessage, loginWithApi } from "../lib/apiAuth"
import type { Team } from "../lib/teams"
import { LegalLinks } from "./Legal"
import { UserGuide } from "./UserGuide"
export type { AuthUser, UserRole } from "../lib/mockAuth"

const input = "mt-1.5 block w-full rounded-xl border border-zinc-300 bg-white px-3 py-3 text-sm font-normal focus:outline-zinc-700"
const primary = "w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
const link = "text-sm font-semibold text-zinc-700 hover:underline"

function AuthPanel({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-8 text-zinc-900">
    <div className="w-full max-w-md space-y-5">
      <Logo className="mx-auto h-24 w-auto sm:h-28" />
      {children}
      <UserGuide audience="access" />
      <LegalLinks />
    </div>
  </main>
}

export function WorkspacePicker({ account, choose, logout }: {
  account: AuthUser
  choose: (role: UserRole) => void
  logout: () => void
}) {
  return <AuthPanel>
    <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6">
      <h1 className="text-2xl font-bold">Choose a workspace</h1>
      <p className="break-all text-sm text-zinc-600">{account.email}</p>
      {account.roles.map(role => <button key={role} onClick={() => choose(role)}
        className="block w-full rounded-xl border border-zinc-300 p-4 text-left font-semibold hover:bg-zinc-50">
        {labels[role]}
      </button>)}
      <button className={link} onClick={logout}>Sign out</button>
    </section>
  </AuthPanel>
}

export function LoginPage({ teams, onLogin, navigate }: {
  teams: Team[]
  onLogin: (user: AuthUser) => void
  navigate: (view: "guest" | "athlete-register" | "coach-apply" | "coach-status") => void
}) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [mode, setMode] = useState<"login" | "recover" | "reset">("login")
  const [code, setCode] = useState("")
  const [enteredCode, setEnteredCode] = useState("")

  function changeMode(next: typeof mode) {
    setMode(next)
    setError("")
    setNotice("")
    setPassword("")
    setVisible(false)
    setEnteredCode("")
  }

  // OAuth is intentionally simulated in the frontend preview. The email field
  // represents the Google account selected by the user, so the same mock
  // account and role checks used by password sign-in still apply.
  function googleSignIn() {
    if (busy) return
    const address = email.trim().toLowerCase()
    setError("")
    setNotice("")
    if (!address) {
      setError("Enter the Google account email to continue.")
      return
    }
    const account = resolveAccount(address, teams)
    if (!account) {
      setError("This Google email is not linked to a preview account. Use one of the listed demo accounts.")
      return
    }
    if (account.blocked) {
      setError("This account has no active access. Contact a system administrator.")
      return
    }
    setBusy(true)
    setNotice("Google sign-in simulated for this browser preview.")
    const role = account.roles.length === 1 ? account.roles[0] : account.roles[0]
    onLogin({ name: account.name, email: account.email, roles: account.roles, role })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const address = email.trim().toLowerCase()
    setError("")
    setNotice("")
    setBusy(true)
    try {
      await new Promise(resolve => setTimeout(resolve, 300))
      const account = resolveAccount(address, teams)
      if (account?.blocked) return setError("This account has no active access. Contact a system administrator.")
      if (mode === "recover") {
        if (!account) return setError("No preview account uses this email.")
        setCode(String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
        changeMode("reset")
      } else if (mode === "reset") {
        if (!account || enteredCode !== code) return setError("Enter the six-digit preview code shown above.")
        if (password.trim().length < 8) return setError("Use at least eight characters for your new password.")
        await storePassword(address, password)
        changeMode("login")
        setNotice("Preview password updated only in this browser. Backend password recovery is not connected yet; seeded demo accounts still use the default password.")
      } else {
        const authenticated = await loginWithApi(address, password)
        onLogin(authenticated)
      }
    } catch (error) {
      setError(apiErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return <AuthPanel>
    <form onSubmit={submit} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7">
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">{mode === "login" ? "Sign in" : "Reset password"}</h1>
        <label className="block text-sm font-medium">Email address
          <input className={input} type="email" required autoComplete="username" readOnly={mode === "reset"}
            value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        {mode === "reset" && <label className="block text-sm font-medium">
          Preview code · {code}
          <input className={input} inputMode="numeric" required maxLength={6} autoComplete="one-time-code"
            value={enteredCode} onChange={event => setEnteredCode(event.target.value)} />
        </label>}
        {mode !== "recover" && <div className="relative">
          <label className="block text-sm font-medium">{mode === "login" ? "Password" : "New password"}
            <input className={input + " pr-12"} type={visible ? "text" : "password"} required
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password} onChange={event => setPassword(event.target.value)} />
          </label>
          <button type="button" aria-label={visible ? "Hide password" : "Show password"}
            className="absolute bottom-1.5 right-2 rounded-lg p-2 hover:bg-zinc-100" onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>}
        {mode !== "login" && <p className="text-sm text-zinc-600">This browser-only simulation displays the reset code here. Use a sample password.</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
        <button className={primary} aria-busy={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "recover" ? "Get preview code" : "Save new password"}</button>
        {mode === "login" && <>
          <div className="flex items-center gap-3 text-xs text-zinc-500" aria-hidden="true">
            <span className="h-px flex-1 bg-zinc-200" />
            <span>or</span>
            <span className="h-px flex-1 bg-zinc-200" />
          </div>
          <button type="button" onClick={googleSignIn} disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
              <path fill="#4285F4" d="M21.35 12.27c0-.68-.06-1.35-.18-1.98H12v3.75h5.23a4.47 4.47 0 0 1-1.94 2.93v2.43h3.14c1.84-1.69 2.92-4.18 2.92-7.13Z" />
              <path fill="#34A853" d="M12 21.5c2.63 0 4.84-.87 6.45-2.36l-3.14-2.43c-.87.58-1.98.92-3.31.92-2.54 0-4.7-1.72-5.47-4.03H3.29v2.5A9.75 9.75 0 0 0 12 21.5Z" />
              <path fill="#FBBC05" d="M6.53 13.6a5.86 5.86 0 0 1 0-3.72v-2.5H3.29a9.75 9.75 0 0 0 0 8.72l3.24-2.5Z" />
              <path fill="#EA4335" d="M12 5.85c1.43 0 2.72.49 3.73 1.45l2.8-2.8C16.84 2.9 14.63 2 12 2a9.75 9.75 0 0 0-8.71 5.38l3.24 2.5C7.3 7.57 9.46 5.85 12 5.85Z" />
            </svg>
            Continue with Google
          </button>
          <p className="text-center text-xs text-zinc-500">Preview mode matches the email above to a demo account.</p>
        </>}
        <button type="button" className={link} onClick={() => changeMode(mode === "login" ? "recover" : "login")}>
          {mode === "login" ? "Forgot password?" : "Back to sign in"}
        </button>
        {mode === "login" && <div className="flex flex-wrap justify-between gap-3 border-t border-zinc-200 pt-4">
          <button type="button" className={link} onClick={() => navigate("athlete-register")}>Register as Athlete</button>
          <button type="button" className={link} onClick={() => navigate("coach-apply")}>Apply as Coach</button>
          <button type="button" className={link} onClick={() => navigate("coach-status")}>Check coach application</button>
        </div>}
      </fieldset>
    </form>
    {mode === "login" && <details className="rounded-xl border border-zinc-200 bg-white p-4 text-sm">
      <summary className="cursor-pointer font-medium">Preview accounts</summary>
      <p className="my-3">Default password <strong>{demoPassword}</strong></p>
      {examples.map(([address, label]) => <p key={address} className="mb-2 break-words"><strong>{label}</strong> · {address}</p>)}
    </details>}
    <button disabled={busy} className={link + " mx-auto block"} onClick={() => navigate("guest")}>Browse as guest</button>
  </AuthPanel>
}
