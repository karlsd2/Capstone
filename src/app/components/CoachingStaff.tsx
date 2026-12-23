import { useState } from "react"
import { assignmentError, coachingStaff, designations, type Designation, type Team } from "../lib/teams"

export function DesignationBadge({ designation }: { designation: Designation }) {
  const color = designation === "Head Coach"
    ? "bg-green-800 text-white"
    : "border border-emerald-200 bg-emerald-50 text-emerald-800"
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{designation}</span>
}

export function StaffList({ team }: { team: Team }) {
  return (
    <span className="grid gap-2 text-sm text-zinc-800 [overflow-wrap:anywhere]">
      {coachingStaff(team).map(coach => (
        <span key={coach.email} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="font-medium">{coach.name}</span>
          <DesignationBadge designation={coach.designation} />
        </span>
      ))}
    </span>
  )
}

export function StaffPanel({ team }: { team: Team }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5">
      <h2 className="mb-3 font-bold text-zinc-900">Coaching staff</h2>
      <StaffList team={team} />
    </section>
  )
}

export function DesignationSelect({ value, onChange, error }: {
  value: Designation
  onChange: (value: Designation) => void
  error?: string
}) {
  return (
    <label className="block text-sm font-semibold text-zinc-700">
      Coaching designation
      <select required className="mt-2 block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 font-normal focus:border-green-700"
        value={value} aria-invalid={!!error} onChange={e => onChange(e.target.value as Designation)}>
        {designations.map(role => <option key={role}>{role}</option>)}
      </select>
      {error && <span role="alert" className="mt-2 block text-sm font-medium text-red-700">{error}</span>}
    </label>
  )
}

export function ManageStaff({ team, coaches, onSave }: {
  team: Team
  coaches: Map<string, string>
  onSave: (team: Team) => void
}) {
  const [editing, setEditing] = useState(false)
  const [email, setEmail] = useState("")
  const available = [...coaches].filter(([email]) => !assignmentError(team, "Assistant Coach", email))
  const error = assignmentError(team, "Assistant Coach", email)

  function close() {
    setEditing(false)
    setEmail("")
  }

  return (
    <section className="space-y-3 border-t border-gray-200 pt-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">Coaching staff</h3>
        {!editing && <button type="button" className="font-semibold text-green-700 hover:underline" onClick={() => setEditing(true)}>+ Add Assistant Coach</button>}
      </div>
      <StaffList team={team} />
      {editing && (
        <form className="space-y-3 rounded-xl bg-zinc-50 p-4" onSubmit={event => {
          event.preventDefault()
          const name = coaches.get(email)
          if (!name || error) return
          onSave({ ...team, assistants: [...team.assistants, { name, email }] })
          close()
        }}>
          <label className="block font-semibold">Verified coach
            <select required value={email} onChange={e => setEmail(e.target.value)}
              className="mt-2 block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 font-normal">
              <option value="">{available.length ? "Select a coach" : "No other verified coaches available"}</option>
              {available.map(([email, name]) => <option key={email} value={email}>{name} · {email}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={close}>Cancel</button>
            <button disabled={!email || !!error} className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-50">Assign Assistant Coach</button>
          </div>
        </form>
      )}
    </section>
  )
}
