import { useId } from "react"
import { FileText, ShieldCheck } from "lucide-react"
import { Brand } from "./Brand"

export const legalDocuments = [
  { id: "privacy", title: "Privacy Policy", icon: ShieldCheck },
  { id: "terms", title: "Terms and Conditions", icon: FileText },
] as const
type LegalDocument = typeof legalDocuments[number]

const sections: Record<LegalDocument["id"], [string, string][]> = {
  privacy: [
    ["What the portal uses",
      "The preview uses names, email addresses, account roles and team affiliations to demonstrate sign-in and team management. Profiles and applications can also include birth date, gender, contact details, emergency contacts, weight, belt history, coaching credentials and supporting document details."],
    ["Who can see records",
      "Coaches review team requests and athlete records. Tournament Officials review coach applications, competition entries and belt promotions. Administrators can see account access, verification status and activity logs. Anyone using this browser can look up a coach application by email or reference number."],
    ["What guests can see",
      "Guests can browse clubs and coaching staff. Published brackets, schedules, scores, results and rankings can identify athletes by name, team and division. Visibility settings in this preview do not hide published records. Officials can also download reports."],
    ["Documents and passwords",
      "The preview saves file names and types for belt and coaching documents, plus file sizes for coach applications. Officials can download submitted coach files while the app remains loaded. The browser stores a password hash for passwords you create or reset. Use a sample password that you do not use elsewhere."],
    ["Where data stays",
      "The app saves demo records in this browser until changed or cleared. Signing out ends the session in this tab but leaves saved records on the device. Others using the same browser profile may access them. The portal loads fonts from Google Fonts, which receives a web request from your browser."],
    ["Review, corrections and removal",
      "Athletes can check and edit details in My Profile. Ask the person running the demo for help accessing, correcting or removing other records, or to raise a privacy concern. On your own device, clearing this site’s browser data removes all locally saved accounts and changes for this site. Downloaded copies remain on the device."],
  ],
  terms: [
    ["Using the preview",
      "These terms apply to guests, athletes, coaches, Tournament Officials and System Administrators. The portal demonstrates registration and tournament management. Confirm real entries, event times, results and promotions with the organizer before relying on them."],
    ["Accounts and permissions",
      "Use only the demo accounts and workspaces you have permission to use. Keep your sign-in details private and sign out on shared devices. Do not impersonate others, bypass role restrictions or change records outside your assigned responsibilities."],
    ["Team membership and verification",
      "Athletes request membership separately from account creation. A Head Coach reviews join requests. Officials review coaching credentials and team affiliations. Approving a proposed team creates the team and assigns its Head Coach. Each team can have one Head Coach and multiple Assistant Coaches."],
    ["Competition and belt records",
      "Coaches submit competition entries and promotion applications for their teams. Officials review entries, prepare Kyorugi brackets or Poomsae performance orders, and publish schedules and results. Declared belt ranks require verification. Submitting an application does not guarantee approval or promotion."],
    ["Responsible use",
      "Use fictional details and sample files you are allowed to share. Never enter real information about children or upload real credentials. Do not use names, results or reports to harass anyone or distribute private records. Report errors or misuse to the person running the demo."],
  ],
}

export function LegalLinks() {
  return <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-zinc-600">
    {legalDocuments.map(doc => (
      <a key={doc.id} href={`?legal=${doc.id}`} target="_blank" rel="noopener"
        className="underline decoration-zinc-300 underline-offset-4 hover:text-zinc-950">
        {doc.title}<span className="sr-only"> (opens in a new tab)</span>
      </a>
    ))}
  </div>
}

export function RegistrationAgreement({ checked, onChange, coach = false }: {
  checked: boolean
  onChange: (checked: boolean) => void
  coach?: boolean
}) {
  const id = useId()
  const link = coach ? "font-semibold text-green-800 underline" : "font-semibold text-red-700 underline"
  return <div className="flex items-start gap-3 text-sm leading-relaxed text-zinc-700">
    <input id={id} type="checkbox" required checked={checked} onChange={event => onChange(event.target.checked)}
      className={`mt-1 size-4 shrink-0 ${coach ? "accent-green-700" : "accent-red-700"}`} />
    <label htmlFor={id} className="text-sm font-normal">
      {coach && "I confirm my application details and agree to credential verification. "}
      I agree to the <a href="?legal=terms" target="_blank" rel="noopener" className={link}>Terms and Conditions</a>
      {" "}and have read the <a href="?legal=privacy" target="_blank" rel="noopener" className={link}>Privacy Policy</a>.
    </label>
  </div>
}

export function LegalPage({ page }: { page: LegalDocument }) {
  return <div className="min-h-dvh bg-slate-50 text-slate-950">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <a href={window.location.pathname} className="inline-flex items-center gap-3 text-sm font-bold">
          <Brand />
        </a>
        <nav aria-label="Portal policies" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
          {legalDocuments.map(doc => <a key={doc.id} href={`?legal=${doc.id}`}
            aria-current={doc.id === page.id ? "page" : undefined}
            className="text-slate-600 hover:underline aria-[current=page]:text-red-700">{doc.title}</a>)}
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
        <page.icon aria-hidden="true" className="size-5 text-red-700" />
        Competition Portal · Browser preview
      </div>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{page.title}</h1>
      <p className="mt-2 text-sm text-slate-600">Last updated December 20, 2026</p>
      <p className="my-6 rounded-xl bg-red-50 px-5 py-4 text-sm leading-6 text-red-950">
        <strong>Use fictional information only.</strong> This demo simulates accounts and tournament records in your browser.
      </p>
      <article className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5 sm:px-8">
        {sections[page.id].map(([heading, text]) => <section key={heading} className="py-5 sm:py-6">
          <h2 className="text-lg font-semibold">{heading}</h2>
          <p className="mt-2 leading-7 text-slate-700">{text}</p>
        </section>)}
      </article>
      <p className="mt-6 text-center text-sm text-slate-600">Close this tab to return to your previous screen.</p>
    </main>
  </div>
}
