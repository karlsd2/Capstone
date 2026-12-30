import { useRef, useState } from "react"
import { useTournamentCatalog } from "../lib/tournamentCatalog"
import { Paginated } from "./Paginated";
import { CalendarDays, Plus, Trash2 } from "lucide-react"
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./ui/dialog"
import { registrationError, registrationPeriod, suggestedWindow, tournamentStatus } from "../lib/tournamentTiming"
import { beltRankOptions } from "../lib/beltRanks"

const statuses = ["Upcoming", "Registration Open", "Registration Closed", "Ongoing", "Completed", "Cancelled"] as const

export interface Division {
  id: string
  event: "Kyorugi" | "Poomsae"
  age: string
  gender: string
  belt: string
  weight: string
}

export interface Tournament {
  id: string
  name: string
  date: string
  endDate: string
  venue: string
  organizer: string
  registrationName?: string
  registrationOpens?: string
  registrationDeadline?: string
  registrationClosedEarly?: boolean
  startsAt?: string
  endsAt?: string
  assignedOfficials?: string
  assignedResources?: string
  status: typeof statuses[number]
  teams: number
  athletes: number
  divisions: Division[]
}

export function tournamentDates(tournament: Tournament) {
  return competitionDates(tournament)
}

export function competitionDates(tournament: Tournament) {
  const formatter = new Intl.DateTimeFormat("en-PH", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  })
  const start = formatter.format(new Date(tournament.date))
  const end = formatter.format(new Date(tournament.endDate))
  return tournament.date === tournament.endDate ? start : `${start} \u2013 ${end}`
}

export function formats(tournament: Tournament) {
  return [...new Set(tournament.divisions.map(d => d.event))].join(" · ")
}

function emptyDivision(): Division {
  return { id: String(Date.now()), event: "Kyorugi", age: "", gender: "Male", belt: "", weight: "" }
}

const input = "mt-1.5 block w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
const primary = "rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
const secondary = "rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"

function DivisionFields({ division, update }: {
  division: Division
  update: (changes: Partial<Division>) => void
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label>Competition format
        <select className={input} value={division.event}
          onChange={e => update({ event: e.target.value as Division["event"], weight: "" })}>
          <option>Kyorugi</option>
          <option>Poomsae</option>
        </select>
      </label>
      <label>Gender
        <select className={input} value={division.gender} onChange={e => update({ gender: e.target.value })}>
          <option>Male</option>
          <option>Female</option>
          <option>Mixed</option>
        </select>
      </label>
      <label>Age category
        <input className={input} required pattern=".*\S.*" maxLength={30} placeholder="Junior (15–17)"
          value={division.age} onChange={e => update({ age: e.target.value })} />
      </label>
      <label>Belt level
        <input className={input} required pattern=".*\S.*" maxLength={30} placeholder="Red–Black Belt"
          value={division.belt} list="tournament-belt-ranks" onChange={e => update({ belt: e.target.value })} />
        <datalist id="tournament-belt-ranks">{beltRankOptions.map(option => <option key={option.value} value={option.value} />)}</datalist>
      </label>
      {division.event === "Kyorugi" && (
        <label className="sm:col-span-2">Weight category
          <input className={input} required pattern=".*\S.*" maxLength={30} placeholder="Above 42 kg to 44 kg"
            value={division.weight} onChange={e => update({ weight: e.target.value })} />
        </label>
      )}
    </div>
  )
}

function Summary({ item }: { item: Tournament }) {
  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <div className="rounded-xl bg-blue-50 p-4">
        <p className="text-xs font-semibold text-blue-800">{tournamentStatus(item)}</p>
        <h3 className="mt-1 text-lg font-bold text-gray-900">{item.name}</h3>
        <p className="mt-1 text-gray-700">{tournamentDates(item)} · {item.venue}</p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {registrationPeriod(item) && <div className="sm:col-span-2"><dt className="text-gray-500">Registration</dt>
          <dd>{registrationPeriod(item)}{item.registrationClosedEarly && " · Closed early"}</dd></div>}
        <div><dt className="text-gray-500">Organizing official</dt><dd>{item.organizer}</dd></div>
        <div><dt className="text-gray-500">Participation</dt><dd>{item.teams} teams · {item.athletes} registered athletes</dd></div>
      </dl>
      <div>
        <h3 className="mb-2 font-semibold">Divisions ({item.divisions.length})</h3>
        <Paginated count={item.divisions.length}>{(start, end) => (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {item.divisions.slice(start, end).map(d => (
              <li key={d.id} className="p-3">
                <p className="font-semibold">{d.event} · {d.age} · {d.gender}</p>
                <p className="mt-1 text-gray-600">{d.belt}{d.weight && " · " + d.weight}</p>
              </li>
            ))}
          </ul>
        )}</Paginated>
      </div>
    </div>
  )
}

interface Props {
  original?: Tournament
  organizer: string
  onClose: () => void
  onSave: (item: Tournament) => void
  onCalendar?: (id: string) => void
  onDraw?: (id: string) => void
}

const steps = ["Information", "Divisions", "Review"]

export function TournamentDialog({ original, organizer, onClose, onSave, onCalendar, onDraw }: Props) {
  const { tournaments } = useTournamentCatalog()
  const [viewing, setViewing] = useState(!!original)
  const [step, setStep] = useState(0)
  const [revealDivision, setRevealDivision] = useState<{ index: number }>()
  const [error, setError] = useState("")
  const startDateRef = useRef<HTMLInputElement>(null)
  const endDateRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<Tournament>(() => original ?? {
    id: String(Date.now()), name: "", date: "", endDate: "", venue: "", organizer,
    status: "Upcoming", teams: 0, athletes: 0, divisions: [emptyDivision()],
  })

  function editTournament() {
    if (!draft.registrationOpens && !draft.registrationDeadline) {
      update({ ...suggestedWindow(draft.date), registrationClosedEarly: draft.status === "Registration Closed" })
    }
    setViewing(false)
  }

  function update(changes: Partial<Tournament>) {
    setError("")
    setDraft(current => ({ ...current, ...changes }))
  }

  function advance(event: React.FormEvent) {
    event.preventDefault()
    // Registrations created before a rename still use the original tournament name.
    const normalize = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase()
    const key = normalize(draft.name)
    if (!key || !draft.venue.trim()) {
      setError("Enter the tournament name and venue.")
      return
    }
    if (tournaments.some(item => item.id !== draft.id &&
      (normalize(item.name) === key || normalize(item.registrationName ?? item.name) === key))) {
      setError("This name is already linked to another tournament. Enter a unique name, including the season if needed.")
      return
    }
    if (step === 0) {
      if (Boolean(draft.startsAt) !== Boolean(draft.endsAt) ||
          (draft.startsAt && draft.endsAt && draft.startsAt >= draft.endsAt)) {
        setError("Enter a start and end time in order, or leave both blank.")
        return
      }
      const issue = registrationError(draft)
      if (issue) {
        setError(issue)
        return
      }
      const name = draft.name.trim()
      update({
        name, venue: draft.venue.trim(),
        registrationName: original?.registrationName ?? (original && original.name !== name ? original.name : undefined),
      })
      setStep(1)
    } else if (step === 1) {
      const divisions = draft.divisions.map(d => ({
        ...d, age: d.age.trim(), weight: d.weight.trim(), belt: d.belt.trim(),
      }))
      const incomplete = divisions.findIndex(d => !d.age || !d.belt || (d.event === "Kyorugi" && !d.weight))
      if (incomplete !== -1) {
        setRevealDivision({ index: incomplete })
        setError(`Complete all required fields in division ${incomplete + 1}.`)
        return
      }
      const keys = divisions.map(d => [d.event, d.gender, d.age, d.belt, d.weight].join("|").toLowerCase())
      if (new Set(keys).size !== keys.length) {
        setError("Two divisions match. Change their categories or remove the duplicate.")
        return
      }
      update({ divisions })
      setStep(2)
    } else {
      onSave({ ...draft, status: tournamentStatus(draft) })
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-2xl bg-white p-0 text-gray-900 sm:max-w-2xl"
        onPointerDownOutside={event => { if (!viewing) event.preventDefault() }}>
        <div className="border-b border-gray-100 p-5">
          <DialogTitle className="pr-8 text-xl font-bold">
            {viewing ? "Tournament Details" : original ? "Edit Tournament" : "New Tournament"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {viewing ? "View event information and divisions." : "Set up the event, configure divisions and review your changes."}
          </DialogDescription>
          {!viewing && (
            <ol className="mt-4 flex gap-2 text-xs font-medium">
              {steps.map((label, index) => (
                <li key={label} aria-current={index === step ? "step" : undefined}
                  className={`flex-1 border-t-2 pt-2 ${index <= step ? "border-blue-700 text-blue-700" : "border-gray-200 text-gray-500"}`}>
                  <span className="hidden sm:inline">{index + 1}. </span>{label}
                </li>
              ))}
            </ol>
          )}
        </div>
        <form onSubmit={advance} className="flex min-h-0 min-w-0 flex-col text-sm">
          <div key={viewing ? "details" : step} className="min-h-0 overflow-y-auto p-5">
            {viewing || step === 2 ? <Summary item={draft} /> : step === 0 ? (
              <div className="grid gap-4 font-medium sm:grid-cols-2">
                <label className="sm:col-span-2">Tournament name
                  <input autoFocus required pattern=".*\S.*" maxLength={150} className={input} value={draft.name}
                    placeholder="Region V Open Championship" onChange={e => update({ name: e.target.value })} />
                </label>
                <label>Start date
                  <span className="relative block">
                  <button type="button" aria-label="Choose start date" onClick={event => { event.preventDefault(); startDateRef.current?.showPicker?.() }} className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded p-1 text-gray-500 hover:bg-gray-100">
                    <CalendarDays aria-hidden="true" className="size-4" />
                  </button>
                  <input ref={startDateRef} required type="date" className={input + " tournament-dialog-date pl-10"} value={draft.date}
                    onClick={event => event.preventDefault()}
                    onChange={e => {
                      const date = e.target.value
                      const previous = suggestedWindow(draft.date)
                      const useDefaults = (draft.registrationOpens || "") === previous.registrationOpens &&
                        (draft.registrationDeadline || "") === previous.registrationDeadline
                      update({ date, endDate: draft.endDate && draft.endDate !== draft.date ? draft.endDate : date,
                        ...(useDefaults && suggestedWindow(date)) })
                  }} />
                  </span>
                </label>
                <label>End date
                  <span className="relative block">
                  <button type="button" aria-label="Choose end date" onClick={event => { event.preventDefault(); endDateRef.current?.showPicker?.() }} className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded p-1 text-gray-500 hover:bg-gray-100">
                    <CalendarDays aria-hidden="true" className="size-4" />
                  </button>
                  <input ref={endDateRef} required type="date" min={draft.date} className={input + " tournament-dialog-date pl-10"} value={draft.endDate}
                    onClick={event => event.preventDefault()}
                    onChange={e => update({ endDate: e.target.value })} />
                  </span>
                </label>
                <label className="sm:col-span-2">Venue
                  <input required pattern=".*\S.*" maxLength={150} className={input} value={draft.venue}
                    placeholder="Venue and municipality" onChange={e => update({ venue: e.target.value })} />
                </label>
                <div>Status
                  <p className="mt-2 text-blue-800">{tournamentStatus(draft)}</p>
                  <p className="text-xs font-normal text-gray-500">Updates automatically</p>
                </div>
                <label>Organizing official
                  <input readOnly className={input + " bg-gray-50"} value={draft.organizer} />
                </label>
                <label>Daily start time
                  <input type="time" className={input} value={draft.startsAt ?? ""}
                    onChange={e => update({ startsAt: e.target.value })} />
                </label>
                <label>Daily end time
                  <input type="time" className={input} value={draft.endsAt ?? ""}
                    onChange={e => update({ endsAt: e.target.value })} />
                </label>
                <fieldset className="grid min-w-0 gap-3 rounded-xl border border-gray-200 p-3 sm:col-span-2 sm:grid-cols-2">
                  <legend className="px-1 font-semibold">Registration</legend>
                  <p className="text-xs font-normal text-gray-600 sm:col-span-2">All times are Philippine time (PHT). Registration closes at the deadline, before competition starts. Allow 3–7 days to prepare draws.</p>
                  <label className="min-w-0">Registration opens
                    <input required type="datetime-local" className={input} value={draft.registrationOpens ?? ""}
                      onChange={e => update({ registrationOpens: e.target.value })} />
                  </label>
                  <label className="min-w-0">Registration deadline
                    <input required type="datetime-local" className={input} value={draft.registrationDeadline ?? ""}
                      onChange={e => update({ registrationDeadline: e.target.value })} />
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={!!draft.registrationClosedEarly}
                      onChange={e => update({ registrationClosedEarly: e.target.checked })} />
                    Close registration early
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={draft.status === "Cancelled"}
                      onChange={e => update({ status: e.target.checked ? "Cancelled" : "Upcoming" })} />
                    Cancel tournament
                  </label>
                </fieldset>
                <label>Assigned officials
                  <input className={input} value={draft.assignedOfficials ?? ""} placeholder="Separate names with commas"
                    onChange={e => update({ assignedOfficials: e.target.value })} />
                </label>
                <label>Assigned equipment or resources
                  <input className={input} value={draft.assignedResources ?? ""} placeholder="Separate resources with commas"
                    onChange={e => update({ assignedResources: e.target.value })} />
                </label>
              </div>
            ) : (
              <div className="space-y-4 font-medium">
                <Paginated count={draft.divisions.length} reveal={revealDivision}>{(start, end) =>
                  draft.divisions.slice(start, end).map((division, index) => (
                  <fieldset key={division.id} className="min-w-0 rounded-xl border border-gray-200 p-4">
                    <legend className="px-1 font-semibold">Division {start + index + 1}</legend>
                    <DivisionFields division={division} update={changes => update({
                      divisions: draft.divisions.map(d => d.id === division.id ? { ...d, ...changes } : d),
                    })} />
                    {draft.divisions.length > 1 && (
                      <button type="button" className="mt-4 flex items-center gap-2 text-xs text-red-700"
                        onClick={() => update({ divisions: draft.divisions.filter(d => d.id !== division.id) })}>
                        <Trash2 className="size-4" /> Remove division {start + index + 1}
                      </button>
                    )}
                  </fieldset>
                ))}</Paginated>
                <button type="button" className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-blue-300 py-3 text-blue-700 hover:bg-blue-50"
                  onClick={() => {
                    setRevealDivision({ index: draft.divisions.length })
                    update({ divisions: [...draft.divisions, emptyDivision()] })
                  }}>
                  <Plus className="size-4" /> Add division
                </button>
              </div>
            )}
          </div>
          {error && <p role="alert" className="px-5 pb-3 text-red-700">{error}</p>}
          <div className={`gap-2 border-t border-gray-100 p-4 ${viewing ? "grid grid-cols-2 max-sm:[&>button]:px-2 sm:flex sm:flex-wrap sm:justify-end" : "flex flex-wrap justify-end"}`}>
            <button type="button" className={secondary} onClick={onClose}>{viewing ? "Close" : "Cancel"}</button>
            {viewing ? (
              <>
                {original && onDraw && <button type="button" className={secondary}
                  onClick={() => onDraw(original.id)}>Open draw</button>}
                {original && onCalendar && <button type="button" className={secondary}
                  onClick={() => onCalendar(original.id)}>Event calendar</button>}
                <button key="edit" type="button" className={primary} onClick={editTournament}>Edit tournament</button>
              </>
            ) : (
              <>
                {step > 0 && <button type="button" className={secondary} onClick={() => { setError(""); setStep(step - 1) }}>Back</button>}
                <button type="submit" className={primary}>
                  {step === 0 ? "Next" : step === 1 ? "Review" : original ? "Save Changes" : "Create Tournament"}
                </button>
              </>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

