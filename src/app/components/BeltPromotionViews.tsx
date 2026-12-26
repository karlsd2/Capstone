import { useEffect, useState, type FormEvent } from "react";
import { Paginated } from "./Paginated";
import {
  acceptsPromotionApplications, beltRecordKey, closePromotionEvent, createPromotionEvent, decidePromotion, pendingApplication, promotionEligibility, readBeltRecords, readPromotionEvents, saveBeltRecord,
  submitPromotion, type BeltRecord, type PromotionAthlete, type PromotionEvent,
} from "../lib/beltPromotions";
import { resultsKey, type ResultBook } from "../lib/competitionResults";
import { readScheduleData } from "../lib/matchSchedule";
import { rosterForTeam } from "../lib/rosters";
import type { Team } from "../lib/teams";
import { dateFromKey, dateKey } from "../lib/tournamentCalendar";
import { coachCompetitionHeading } from "./CoachCompetitionPages";
import { beltRankOptions } from "../lib/beltRanks";
import { BeltBadge } from "./BeltBadge";

const input = "mt-1 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal";
const primary = "rounded-lg role-primary-bg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-zinc-700";

const openBeltDatePickerFromIcon = (event: React.MouseEvent<HTMLInputElement>) => {
  const input = event.currentTarget as HTMLInputElement & { showPicker?: () => void };
  const bounds = input.getBoundingClientRect();
  if (event.clientX - bounds.left <= 48) input.showPicker?.();
};

function teamAthletes(team: Team, activeOnly = false): PromotionAthlete[] {
  return rosterForTeam(team).filter(athlete => !activeOnly || athlete.status === "Active").map((athlete) => ({
    key: beltRecordKey(team.id, athlete.athleteId), name: athlete.name, team: team.name, belt: athlete.belt,
  }));
}

function recordedBooks() {
  return Object.values(readScheduleData<ResultBook>(resultsKey));
}

export function OfficialBeltPromotions({ teams, official, books }: {
  teams: Team[];
  official: string;
  books: ResultBook[];
}) {
  const [records, setRecords] = useState(readBeltRecords);
  const [events, setEvents] = useState(readPromotionEvents);
  const [selected, setSelected] = useState("");
  const [reviewApplication, setReviewApplication] = useState(false);
  const athletes = teams.flatMap(team => teamAthletes(team));
  const queue = Object.values(records).flatMap((record) => {
    const application = pendingApplication(record);
    return application ? [{ record, application }] : [];
  });
  const eventLabel = (event: Pick<PromotionEvent, "name" | "date" | "endDate">) => `${event.name} (${event.date}${event.endDate && event.endDate !== event.date ? ` – ${event.endDate}` : ""})`;
  const eventOptions = new Map(Object.values(events).sort((a, b) => b.date.localeCompare(a.date))
    .map((event) => [event.id, eventLabel(event)]));
  const previous = "previous-applications";
  for (const { application } of queue) {
    const event = application.event;
    if (event && !eventOptions.has(event.id)) eventOptions.set(event.id, eventLabel(event));
    if (!event) eventOptions.set(previous, "Applications submitted before event selection");
  }
  const [chosenEvent, setChosenEvent] = useState("");
  const eventId = eventOptions.has(chosenEvent) ? chosenEvent : eventOptions.keys().next().value ?? "";
  const pending = queue.filter(({ application }) => (application.event?.id ?? previous) === eventId);

  function selectEvent(id: string) {
    setChosenEvent(id);
    if (reviewApplication) setSelected("");
  }

  function selectAthlete(key: string, review: boolean) {
    setSelected(key);
    setReviewApplication(review);
  }
  const athlete = athletes.find((item) => item.key === selected) ?? records[selected]?.athlete;
  const choices = new Map(athletes.map((item) => [item.key, item]));
  for (const record of Object.values(records)) {
    if (!choices.has(record.athlete.key)) choices.set(record.athlete.key, record.athlete);
  }
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-zinc-900">Belt Promotions</h1>
        <p className="mt-1 text-sm text-zinc-600">Create a promotion event, verify athlete eligibility, and review coach applications.</p>
      </header>
      <OfficialPromotionEvents official={official} events={events}
        onEventSaved={(event, created) => {
          setEvents((current) => ({ ...current, [event.id]: event }));
          if (created) selectEvent(event.id);
        }} />
      <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-semibold">Coach applications</h2>
            <p className="mt-1 text-sm text-zinc-600">Review eligible athletes submitted for the selected event.</p>
          </div>
          {eventOptions.size > 0 && <label className="w-full max-w-sm text-sm font-semibold">Promotion event
            <select className={input} value={eventId} onChange={(event) => selectEvent(event.target.value)}>
              {[...eventOptions].map(([id, label]) => {
                const count = queue.filter(({ application }) => (application.event?.id ?? previous) === id).length;
                return <option key={id} value={id}>{label} ({count} pending)</option>;
              })}
            </select>
          </label>}
        </div>
        {pending.length > 0 ? <Paginated count={pending.length} filters={[chosenEvent]}>{(start, end) => (
          <ul className="divide-y divide-gray-100">
            {pending.slice(start, end).map(({ record, application }) => (
              <li key={record.athlete.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-zinc-900">{record.athlete.name}</p>
                  <p className="text-sm text-zinc-600">{record.athlete.team}. Applying for {application.target}</p>
                </div>
                <button type="button" className={secondary} onClick={() => selectAthlete(record.athlete.key, true)}>
                  Review application
                </button>
              </li>
            ))}
          </ul>
        )}</Paginated> : <p className="rounded-lg bg-gray-50 p-3 text-sm text-zinc-600">
          {eventId ? "No applications awaiting a decision for this event." : "Create a promotion event above to receive coach applications."}
        </p>}
      </section>
      <details className="rounded-xl border border-gray-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold">Verify athlete eligibility</summary>
        <p className="mb-3 mt-2 text-sm text-zinc-600">Verify the current belt record so a coach can apply when the athlete meets the requirements.</p>
        <label className="block max-w-md text-sm font-semibold">Athlete
          <select className={input} value={reviewApplication ? "" : selected}
            onChange={(event) => selectAthlete(event.target.value, false)}>
            <option value="">Select an athlete</option>
            {[...choices.values()].sort((a, b) => a.name.localeCompare(b.name)).map((item) =>
              <option key={item.key} value={item.key}>{item.name} ({item.team})</option>)}
          </select>
        </label>
      </details>
      {athlete && <OfficialReview key={JSON.stringify([athlete.key, reviewApplication])} reviewApplication={reviewApplication} athlete={athlete} record={records[athlete.key]}
        official={official} books={books} onSaved={(next) => setRecords((previous) => ({ ...previous, [athlete.key]: next }))} />}
    </div>
  );
}

function OfficialPromotionEvents({ official, events, onEventSaved }: {
  official: string;
  events: Record<string, PromotionEvent>;
  onEventSaved: (event: PromotionEvent, created: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [venue, setVenue] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const today = dateKey(new Date());

  function create(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    try {
      const event = createPromotionEvent(name, date, endDate, venue, official);
      onEventSaved(event, true);
      setName(""); setDate(""); setEndDate(""); setVenue(""); setError("");
      setMessage("Promotion event created. Verified coaches can now apply.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not create the promotion event.");
    }
  }

  function close(id: string) {
    try {
      const event = closePromotionEvent(id);
      onEventSaved(event, false);
      setError("");
      setMessage("Applications closed. Submitted applications remain available for review.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not close applications.");
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
      <h2 className="font-semibold text-zinc-900">Promotion events</h2>
      <form onSubmit={create} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-medium">Event name
            <input className={input} required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="text-sm font-medium">Start date
            <input className={`${input} belt-date-input`} type="date" min={today} required value={date} onClick={openBeltDatePickerFromIcon} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="text-sm font-medium">End date
            <input className={`${input} belt-date-input`} type="date" min={date || today} required value={endDate} onClick={openBeltDatePickerFromIcon} onChange={(e) => setEndDate(e.target.value)} />
          </label>
          <label className="text-sm font-medium">Venue
            <input className={input} required value={venue} onChange={(e) => setVenue(e.target.value)} />
          </label>
        </div>
        <button className={primary}>Create event and open applications</button>
      </form>
      <Paginated count={Object.keys(events).length}>{(start, end) => (
        <ul className="divide-y divide-gray-100">
          {Object.values(events).sort((a, b) => a.date.localeCompare(b.date)).slice(start, end).map((event) => {
            const open = acceptsPromotionApplications(event, today);
            return <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-medium">{event.name}</p>
                <p className="text-sm text-zinc-600">{event.date}{event.endDate && event.endDate !== event.date ? ` – ${event.endDate}` : ""}, {event.venue}. {open ? "Applications open" : "Applications closed"}</p>
              </div>
              {open && <button type="button" className={secondary} onClick={() => close(event.id)}>Close applications</button>}
            </li>;
          })}
        </ul>
      )}</Paginated>
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}

function OfficialReview({ athlete, record, official, books, onSaved, reviewApplication }: {
  athlete: PromotionAthlete;
  record?: BeltRecord;
  official: string;
  books: ResultBook[];
  onSaved: (record: BeltRecord) => void;
  reviewApplication: boolean;
}) {
  const [since, setSince] = useState(record?.since ?? "");
  const [belt, setBelt] = useState(record?.belt ?? (/\w/.test(athlete.belt) ? athlete.belt : ""));
  const [email, setEmail] = useState(record?.email ?? "");
  const [verified, setVerified] = useState(Boolean(record?.verified));
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const pending = pendingApplication(record);
  const today = dateKey(new Date());
  const hasPromotion = record?.applications.some((item) => item.decision?.approved);

  function saveEvidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();
    try {
      if (normalized && Object.values(readBeltRecords()).some((item) =>
        item.athlete.key !== athlete.key && item.email === normalized)) throw new Error("That athlete email is already linked to a belt record.");
      const next = saveBeltRecord(athlete.key, (current) => ({
        athlete,
        belt: current?.belt ?? belt.trim(),
        since: current?.applications.some((item) => item.decision?.approved) ? current.since : since,
        email: normalized,
        verified: verified ? { by: official, at: new Date().toISOString() } : undefined,
        applications: current?.applications ?? [],
      }));
      onSaved(next);
      setError("");
      setMessage("Eligibility record saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save the record.");
    }
  }

  function decide(approved: boolean) {
    try {
      const next = saveBeltRecord(athlete.key, (current) => {
        if (!current || pendingApplication(current)?.submitted.at !== pending?.submitted.at)
          throw new Error("The application changed. Reopen Belt Promotions before deciding.");
        return decidePromotion(current, recordedBooks(), approved, notes, official);
      });
      onSaved(next);
      setSince(next.since);
      setBelt(next.belt);
      setVerified(Boolean(next.verified));
      setNotes("");
      setError("");
      setMessage(approved ? `Final approval recorded. Current belt is now ${next.belt}.` : "Application declined.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save the decision.");
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
      <h2 className="font-semibold">{athlete.name} ({athlete.team})</h2>
      <form onSubmit={saveEvidence} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-medium">Current belt
            <input className={input} list="official-belt-ranks" value={belt} required pattern=".*\S.*" readOnly={Boolean(record)}
              onChange={(event) => setBelt(event.target.value)} />
            <datalist id="official-belt-ranks">{beltRankOptions.map(option => <option key={option.value} value={option.value} />)}</datalist>
          </label>
          <label className="text-sm font-medium">Date current belt was awarded
            <input className={`${input} belt-date-input`} type="date" required max={today} readOnly={hasPromotion} onClick={openBeltDatePickerFromIcon}
              value={since} onChange={(event) => setSince(event.target.value)} />
          </label>
          <label className="text-sm font-medium">Athlete sign-in email (optional)
            <input className={input} type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={verified} onChange={(event) => setVerified(event.target.checked)} />
          I verify the current grade record for promotion eligibility.
        </label>
        <button className={secondary}>Save eligibility record</button>
      </form>
      {record && <Eligibility record={record} books={books} />}
      {reviewApplication && pending && record && (
        <div className="space-y-3 border-t border-gray-100 pt-4">
          <h3 className="font-semibold">Application for {pending.target}</h3>
          {pending.event && <p className="text-sm font-medium">{pending.event.name} ({pending.event.date}{pending.event.endDate && pending.event.endDate !== pending.event.date ? ` – ${pending.event.endDate}` : ""}, {pending.event.venue})</p>}
          <p className="text-sm text-zinc-600">Submitted by {pending.submitted.by} on {pending.submitted.at.slice(0, 10)}.</p>
          <label className="block text-sm font-medium">Decision notes (required when declining)
            <textarea className={input} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} disabled={!promotionEligibility(record, books, today).eligible}
              onClick={() => decide(true)}>Approve and update belt</button>
            <button type="button" className={secondary} onClick={() => decide(false)}>Decline application</button>
          </div>
        </div>
      )}
      {record && <ApplicationHistory record={record} />}
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}

function Eligibility({ record, books }: { record: BeltRecord; books: ResultBook[] }) {
  const status = promotionEligibility(record, books, dateKey(new Date()));
  return (
    <div className="rounded-lg bg-gray-50 p-4 text-sm text-zinc-700">
      <p className="font-semibold">{status.eligible ? "Eligible for promotion review" : "Eligibility requirements in progress"}</p>
      <ul className="mt-2 space-y-1">
        <li>Time in current grade: {status.months} of {status.minimumMonths} months</li>
        <li>Tournaments with recorded outcomes in this grade: {status.competitions} of {status.minimumCompetitions}</li>
        <li>Prior official verification: {record.verified ? `Confirmed by ${record.verified.by}` : "Awaiting verification"}</li>
      </ul>
    </div>
  );
}

function ApplicationHistory({ record }: { record: BeltRecord }) {
  const decided = record.applications.filter((item) => item.decision).slice().reverse();
  if (!decided.length) return null;
  return (
    <details className="rounded-lg border border-gray-200 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Application history</summary>
      <Paginated count={decided.length}>{(start, end) => (
        <ul className="mt-2 divide-y divide-gray-100">
          {decided.slice(start, end).map((item) => <li key={item.submitted.at} className="py-2">
            {item.event && <span className="block font-medium">{item.event.name} ({item.event.date})</span>}
            {item.target}: {item.decision?.approved ? "Approved" : "Declined"} by {item.decision?.by} on {item.decision?.at.slice(0, 10)}
            {item.decision?.notes && <p className="text-zinc-600">{item.decision.notes}</p>}
          </li>)}
        </ul>
      )}</Paginated>
    </details>
  );
}

export function CoachBeltPromotions({ team, coach }: { team?: Team; coach: string }) {
  const [eventId, setEventId] = useState("");
  const [selected, setSelected] = useState("");
  const [records, setRecords] = useState(readBeltRecords);
  const [target, setTarget] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const refresh = () => setRecords(readBeltRecords());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  const athletes = team ? teamAthletes(team) : [];
  const activeKeys = new Set(team ? teamAthletes(team, true).map(athlete => athlete.key) : []);
  const athlete = athletes.find(item => item.key === selected);
  const record = athlete ? records[athlete.key] : undefined;
  const books = recordedBooks();
  const today = dateKey(new Date());
  const events = Object.values(readPromotionEvents())
    .filter(event => acceptsPromotionApplications(event, today))
    .sort((first, second) => first.date.localeCompare(second.date));
  const promotionEvent = events.find(event => event.id === eventId);
  const pending = pendingApplication(record);
  const canApply = record && activeKeys.has(selected) && promotionEligibility(record, books, today).eligible && !pending;
  const applications = athletes.flatMap(item => (records[item.key]?.applications ?? []).map(application => ({ athlete: item, application })))
    .sort((first, second) => second.application.submitted.at.localeCompare(first.application.submitted.at));

  function selectAthlete(key: string) {
    setSelected(key);
    setTarget("");
    setError("");
    setMessage("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!team || !athlete || !record || !activeKeys.has(athlete.key)) return;
    setMessage("");
    try {
      const next = saveBeltRecord(athlete.key, (current) => {
        if (!current || current.athlete.key !== athlete.key || current.athlete.team !== team.name) {
          throw new Error("The official belt record could not be found for this team.");
        }
        return submitPromotion(current, recordedBooks(), target, coach, readPromotionEvents()[eventId]);
      });
      setRecords(previous => ({ ...previous, [athlete.key]: next }));
      setTarget("");
      setMessage("Application submitted for final official approval.");
      setError("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not submit the application.");
    }
  }

  return <div className="space-y-5">
    <header className={coachCompetitionHeading}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Belt Promotions</h1>
      <p className="mt-1 text-sm text-slate-600">Check roster eligibility, apply to an official promotion event, and track decisions.</p>
    </header>
    {!team ? <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">A verified team affiliation is needed to submit applications.</p> : <>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-950">New promotion application</h2>
          <label className="block text-sm font-semibold">Promotion event
            <select className={input} value={promotionEvent?.id ?? ""} onChange={event => {
              setEventId(event.target.value); setError(""); setMessage("");
            }}>
              <option value="">{events.length ? "Select an open event" : "No open promotion events"}</option>
              {events.map(event => <option key={event.id} value={event.id}>{event.name} · {event.date}{event.endDate && event.endDate !== event.date ? ` – ${event.endDate}` : ""}</option>)}
            </select>
          </label>
          {promotionEvent && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{promotionEvent.date}{promotionEvent.endDate && promotionEvent.endDate !== promotionEvent.date ? ` – ${promotionEvent.endDate}` : ""} · {promotionEvent.venue}</p>}
          <label className="block text-sm font-semibold">Roster athlete
            <select className={input} value={selected} onChange={event => selectAthlete(event.target.value)}>
              <option value="">{athletes.length ? "Select a roster athlete" : "No athletes on this roster"}</option>
              {athletes.map(item => <option key={item.key} value={item.key}>{item.name}{activeKeys.has(item.key) ? "" : " (inactive)"}</option>)}
            </select>
          </label>
          {athlete && !record && <p className="text-sm text-slate-600">An official needs to record this athlete?s current grade before eligibility can be checked.</p>}
          {record && <>
            <p className="text-sm text-slate-700">Official current belt: <strong><BeltBadge belt={record.belt} /></strong> · Since {record.since}</p>
            <Eligibility record={record} books={books} />
            {pending ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Awaiting final official approval{pending.event ? " for " + pending.event.name : ""}.</p> :
              !activeKeys.has(selected) ? <p className="text-sm text-slate-600">Only active roster athletes can apply.</p> : null}
            {canApply && promotionEvent && <form onSubmit={submit} className="space-y-3">
              <label className="block text-sm font-semibold">Target belt
                <input className={input} list="promotion-target-belts" required maxLength={60} value={target} onChange={event => setTarget(event.target.value)} />
                <datalist id="promotion-target-belts">{beltRankOptions.map(option => <option key={option.value} value={option.value} />)}</datalist>
              </label>
              <button className={primary}>Submit for official approval</button>
            </form>}
            {canApply && !promotionEvent && <p className="text-sm text-slate-600">Select an open promotion event to submit an application.</p>}
          </>}
          {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </section>
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <h2 className="border-b border-slate-100 px-5 py-4 font-semibold text-slate-950">Team application history</h2>
          {applications.length ? <Paginated count={applications.length}>{(start, end) => (
            <ul className="divide-y divide-slate-100">
              {applications.slice(start, end).map(({ athlete: item, application }) => {
                const status = !application.decision ? "Pending official review" : application.decision.approved ? "Approved" : "Declined";
                return <li key={item.key + ":" + application.submitted.at} className="flex flex-wrap items-start justify-between gap-2 px-5 py-4 text-sm">
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <button type="button" className="font-semibold role-primary-text hover:underline" onClick={() => selectAthlete(item.key)}>{item.name}</button>
                    <p className="mt-1 text-slate-700">{application.event?.name ?? "Promotion application"} ? {application.target}</p>
                    <p className="text-xs text-slate-600">Submitted {application.submitted.at.slice(0, 10)}
                      {application.decision && " ? Reviewed " + application.decision.at.slice(0, 10)}</p>
                    {application.decision?.notes && <p className="mt-1 text-slate-600">Official?s note: {application.decision.notes}</p>}
                  </div>
                  <span className={"rounded-full px-3 py-1 text-xs font-semibold " +
                    (!application.decision ? "bg-amber-50 text-amber-900" : application.decision.approved ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800")}>
                    {status}
                  </span>
                </li>;
              })}
            </ul>
          )}</Paginated> : <p className="p-5 text-sm text-slate-600">No promotion applications have been submitted for this roster.</p>}
        </section>
      </div>
    </>}
  </div>;
}

type AthleteBeltMembership = { teamId: number; athleteId: string; coach: string };

function athleteBeltProgress(membership: AthleteBeltMembership) {
  const key = beltRecordKey(membership.teamId, membership.athleteId);
  const record = readBeltRecords()[key];
  if (record) {
    return { record, status: promotionEligibility(record, recordedBooks(), dateKey(new Date())) };
  }

}

export function athleteBeltSummary(membership: AthleteBeltMembership) {
  const progress = athleteBeltProgress(membership);
  if (!progress) return undefined;
  const { record, status } = progress;
  return {
    rank: record.belt,
    status: pendingApplication(record) ? "Application under review"
      : status.eligible ? "Eligible for promotion review" : "Requirements still in progress",
  };
}

export function AthleteBeltPromotion({ membership }: { membership: AthleteBeltMembership }) {
  const progress = athleteBeltProgress(membership);
  const record = progress?.record;
  const status = progress?.status;
  const formatDate = (value: string) => dateFromKey(value.slice(0, 10)).toLocaleDateString("en-PH", { dateStyle: "medium" });
  const requirements = status ? [
    { label: "Time in current grade", detail: `${status.months} of ${status.minimumMonths} months`, met: status.months >= status.minimumMonths },
    { label: "Recorded competitions in this grade", detail: `${status.competitions} of ${status.minimumCompetitions} tournaments`, met: status.competitions >= status.minimumCompetitions },
    { label: "Prior official verification", detail: record?.verified ? `Verified by ${record.verified.by}` : "Awaiting an official’s verification", met: Boolean(record?.verified) },
  ] : [];

  return <div className="space-y-5">
    <header>
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">My Belt Progress</h1>
      <p className="mt-1 text-sm text-zinc-600">Track your current belt, eligibility, and promotion applications.</p>
    </header>
    {record && status ? <>
      <section className="rounded-2xl border border-zinc-200 border-t-4 border-t-red-600 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-600">Current belt</h2>
            <p className="mt-1 text-xl font-bold text-zinc-900"><BeltBadge belt={record.belt} /></p>
            <p className="mt-1 text-sm text-zinc-600">Since {formatDate(record.since)}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${status.eligible ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
            {status.eligible ? "Eligible for promotion review" : "Requirements in progress"}
          </span>
        </div>
      </section>
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900">Eligibility requirements</h2>
        <ul className="mt-2 divide-y divide-zinc-100">
          {requirements.map(({ label, detail, met }) => <li key={label} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
            <div><p className="font-medium text-zinc-900">{label}</p><p className="text-zinc-600">{detail}</p></div>
            <span className={met ? "font-semibold text-emerald-700" : "font-semibold text-amber-800"}>{met ? "Met" : "Pending"}</span>
          </li>)}
        </ul>
      </section>
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900">Promotion applications</h2>
        <p className="mt-1 text-sm text-zinc-600">Your coach submits your application for a promotion event. A tournament official makes the final decision.</p>
        {!record.applications.length && <p className="mt-3 text-sm text-zinc-600">No applications have been submitted for you yet.</p>}
        <Paginated count={record.applications.length}>{(start, end) => (
          <ul className="mt-2 divide-y divide-zinc-100">
            {record.applications.slice().reverse().slice(start, end).map(item => <li key={item.submitted.at} className="space-y-1 py-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-semibold text-zinc-900">{item.event?.name ?? "Belt promotion application"} · {item.target}</p>
                <span className="font-medium text-zinc-700">{item.decision ? (item.decision.approved ? "Approved" : "Declined") : "Awaiting official review"}</span>
              </div>
              {item.event && <p className="text-zinc-600">{formatDate(item.event.date)}{item.event.endDate && item.event.endDate !== item.event.date ? ` – ${formatDate(item.event.endDate)}` : ""} · {item.event.venue}</p>}
              <p className="text-zinc-600">Submitted by {item.submitted.by} on {formatDate(item.submitted.at)}</p>
              {item.decision && <p className="text-zinc-600">Decision by {item.decision.by} on {formatDate(item.decision.at)}</p>}
              {item.decision?.notes && <p className="break-words text-zinc-700">{item.decision.notes}</p>}
            </li>)}
          </ul>
        )}</Paginated>
      </section>
    </> : <section className="rounded-2xl border border-zinc-200 border-t-4 border-t-red-600 bg-white p-5">
      <h2 className="font-semibold text-zinc-900">No official belt record yet</h2>
      <p className="mt-1 text-sm text-zinc-600">Ask Coach {membership.coach} to coordinate with a tournament official to record your current belt rank.</p>
    </section>}
  </div>;
}
