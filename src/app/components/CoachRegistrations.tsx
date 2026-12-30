import { useEffect, useState, type FormEvent } from "react";
import { Paginated } from "./Paginated";
import { useTournamentCatalog } from "../lib/tournamentCatalog";
import { rosterForTeam } from "../lib/rosters";
import { athleteAge } from "../lib/athleteProfiles";
import { registrationPeriod } from "../lib/tournamentTiming";
import { divisionLabel, registrationDivision, readTournamentRegistrations, submitTournamentRegistration } from "../lib/registrations";
import { registrationStatuses } from "../lib/officialReports";
import type { Team } from "../lib/teams";
import { coachCompetitionHeading } from "./CoachCompetitionPages";
import { beltRankOptions } from "../lib/beltRanks";
import { BeltBadge } from "./BeltBadge";
import { createTournamentRegistrationApi, listTeamRegistrationsApi } from "../lib/apiRegistrations";
import { getTeamRosterApi, type ApiAthleteMembership } from "../lib/apiAthlete";

const field = "mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal disabled:bg-slate-50";

export function CoachRegistrations({ team, coach, initialTournamentId, onTournaments, apiEnabled = false }: {
  team?: Team; coach: string; initialTournamentId?: string; onTournaments: () => void; apiEnabled?: boolean;
}) {
  const { tournaments } = useTournamentCatalog();
  const [registrations, setRegistrations] = useState(readTournamentRegistrations);
  const [tournamentId, setTournamentId] = useState(initialTournamentId ?? "");
  const [divisionId, setDivisionId] = useState("");
  const [athleteId, setAthleteId] = useState("");
  const [ageOverride, setAgeOverride] = useState<string>();
  const [beltInput, setBeltInput] = useState("");
  const [status, setStatus] = useState("all");
  const [reviewTournamentId, setReviewTournamentId] = useState(initialTournamentId ?? "");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [apiRoster, setApiRoster] = useState<ApiAthleteMembership[]>([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiAvailable, setApiAvailable] = useState(false);
  const available = tournaments.filter(item => item.status === "Registration Open");
  const tournament = available.find(item => item.id === tournamentId);
  const division = tournament?.divisions.find(item => item.id === divisionId);
  const localAthletes = team ? rosterForTeam(team).filter(item => item.status === "Active") : [];
  const athletes = apiAvailable
    ? localAthletes.filter(item => apiRoster.some(rosterItem => rosterItem.athlete.profile?.id === item.athleteId ||
      rosterItem.athlete.id === item.athleteId ||
      rosterItem.athlete.fullName.trim().toLowerCase() === item.name.trim().toLowerCase()))
    : localAthletes;
  const athlete = athletes.find(item => item.athleteId === athleteId);
  const entries = registrations.filter(item => item.team === team?.name);
  const priorEntry = [...entries].reverse().find(entry => athlete && entry.status === "approved" &&
    (entry.athleteId ? entry.athleteId === athlete.athleteId : entry.athleteName === athlete.name));
  const profileAge = athlete?.birthdate && tournament ? athleteAge(athlete.birthdate, tournament.date) : undefined;
  const suggestedAge = profileAge ?? priorEntry?.age;
  const age = ageOverride ?? (suggestedAge === undefined ? "" : String(suggestedAge));
  const reviewTournament = tournaments.find(item => item.id === reviewTournamentId);
  const filtered = entries.filter(item =>
    (status === "all" || item.status === status) &&
    (!reviewTournament || item.tournament === (reviewTournament.registrationName ?? reviewTournament.name)));
  const belt = athlete?.belt?.trim();
  const knownBelt = belt && !["—", "-", "Not provided"].includes(belt);

  useEffect(() => {
    if (!apiEnabled || !team) return;
    let mounted = true;
    setApiLoading(true);
    Promise.all([listTeamRegistrationsApi(team.id), getTeamRosterApi(team.id)]).then(([nextRegistrations, nextRoster]) => {
      if (!mounted) return;
      setRegistrations(nextRegistrations);
      setApiRoster(nextRoster);
      setApiAvailable(true);
    }).catch(() => {
      // Keep the browser preview available when the API is offline.
      if (mounted) setApiAvailable(false);
    }).finally(() => { if (mounted) setApiLoading(false); });
    return () => { mounted = false; };
  }, [apiEnabled, team?.id]);

  useEffect(() => {
    const refresh = () => setRegistrations(readTournamentRegistrations());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  function chooseAthlete(id: string) {
    setAthleteId(id);
    setAgeOverride(undefined);
    setBeltInput("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!team || !tournament || !division || !athlete) return;
    setError("");
    setNotice("");
    const competitionAge = Number(age);
    const limit = division.age.match(/\b(\d+)\s*[–—-]\s*(\d+)\b/);
    if (!Number.isInteger(competitionAge) || competitionAge < 1 ||
        (limit && (competitionAge < Number(limit[1]) || competitionAge > Number(limit[2])))) {
      setError("Enter a valid competition age for " + division.age + ".");
      return;
    }
    if (["Male", "Female"].includes(athlete.gender) && ["Male", "Female"].includes(division.gender) && athlete.gender !== division.gender) {
      setError("Select a division that matches the athlete’s roster category.");
      return;
    }
    const entryBelt = knownBelt ? belt : beltInput.trim();
    if (!entryBelt) {
      setError("Enter the athlete’s current belt.");
      return;
    }
    try {
      if (apiEnabled && apiAvailable && team.id) {
        const serverAthlete = apiRoster.find(item => item.athlete.profile?.id === athlete.athleteId ||
          item.athlete.id === athlete.athleteId ||
          item.athlete.fullName.trim().toLowerCase() === athlete.name.trim().toLowerCase());
        if (!serverAthlete) {
          throw new Error("This roster athlete is not linked to an active account. Refresh the roster and try again.");
        }
        const saved = await createTournamentRegistrationApi({
          tournamentId: tournament.id,
          tournamentName: tournament.registrationName ?? tournament.name,
          athleteAccountId: serverAthlete.athlete.id,
          athleteId: athlete.athleteId,
          athleteName: athlete.name,
          teamId: team.id,
          teamName: team.name,
          coachName: coach,
          division: registrationDivision(division),
          divisionGender: division.gender,
          divisionAge: division.age,
          belt: entryBelt,
          weight: division.weight || "N/A",
          age: competitionAge,
          competitionDate: tournament.date,
          registrationOpen: true,
        });
        setRegistrations(current => [saved, ...current.filter(item => item.apiId !== saved.apiId)]);
        setReviewTournamentId(tournament.id);
        setStatus("all");
        setNotice(athlete.name + " is registered for " + tournament.name + ".");
        setAthleteId("");
        setAgeOverride(undefined);
        setBeltInput("");
        return;
      }
      setRegistrations(submitTournamentRegistration(tournament.id, {
        athleteId: athlete.athleteId, athleteName: athlete.name, team: team.name, coach, belt: entryBelt,
        tournament: tournament.registrationName ?? tournament.name,
        division: registrationDivision(division), weight: division.weight || "N/A", age: competitionAge,
      }));
      setReviewTournamentId(tournament.id);
      setStatus("all");
      setNotice(athlete.name + " is registered for " + tournament.name + ".");
      setAthleteId("");
      setAgeOverride(undefined);
      setBeltInput("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not submit this registration.");
    }
  }

  return <div className="space-y-5">
    <header className={coachCompetitionHeading}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Athlete Registrations</h1>
      <p className="mt-1 text-sm text-slate-600">Registration is immediate. If an official removes an incorrect entry, the reason appears below.</p>
    </header>
    {team ? <>
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-950">New entry</h2>
          <button type="button" onClick={onTournaments} className="text-sm font-semibold role-primary-text hover:underline">Browse tournaments</button>
        </div>
        {!available.length || !athletes.length ? <p className="mt-3 text-sm text-slate-600">
          {!available.length ? "No tournaments are open for registration." : "Your team has no active roster athletes to register."}
        </p> : <form className="mt-4 space-y-4" onSubmit={submit}>
          {tournament && registrationPeriod(tournament) && <p className="text-sm text-slate-600">Registration · {registrationPeriod(tournament)}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            <label className="min-w-0 text-sm font-semibold">Tournament
              <select required className={field} value={tournament?.id ?? ""} onChange={event => {
                setTournamentId(event.target.value);
                setDivisionId("");
                setAgeOverride(undefined);
              }}>
                <option value="">Select an open tournament</option>
                {available.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="min-w-0 text-sm font-semibold">Competition division
              <select required disabled={!tournament} className={field} value={divisionId} onChange={event => setDivisionId(event.target.value)}>
                <option value="">{tournament && !tournament.divisions.length ? "No divisions announced" : "Select a division"}</option>
                {tournament?.divisions.map(item => <option key={item.id} value={item.id}>{registrationDivision(item)}{item.weight && " / " + item.weight}</option>)}
              </select>
            </label>
            <label className="min-w-0 text-sm font-semibold">Roster athlete
              <select required className={field} value={athleteId} onChange={event => chooseAthlete(event.target.value)}>
                <option value="">Select an active athlete</option>
                {athletes.map(item => <option key={item.athleteId} value={item.athleteId}>{item.name} · {item.athleteId}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">Age at competition
              <input className={field} type="number" min="1" step="1" required value={age} onChange={event => setAgeOverride(event.target.value)} />
              {profileAge !== undefined && <span className="mt-1 block text-xs font-normal text-slate-600">Calculated from the profile birthdate and tournament date.</span>}
            </label>
            {athlete && !knownBelt && <label className="text-sm font-semibold">Current belt
              <input className={field} list="coach-registration-belts" required maxLength={60} value={beltInput} onChange={event => setBeltInput(event.target.value)} />
              <datalist id="coach-registration-belts">{beltRankOptions.map(option => <option key={option.value} value={option.value} />)}</datalist>
            </label>}
          </div>
          {athlete && (knownBelt || athlete.weightKg) && <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            {knownBelt && <p className="flex items-center gap-1">Current roster belt <strong><BeltBadge belt={belt} /></strong></p>}
            {athlete.weightKg && <p>Profile weight <strong>{athlete.weightKg} kg</strong></p>}
          </div>}
          <button disabled={!athlete || !division || apiLoading} className="rounded-lg role-primary-bg role-primary-bg-hover px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{apiLoading ? "Loading roster…" : "Register athlete"}</button>
          {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </form>}
      </section>
      <section className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <h2 className="font-semibold text-slate-950">Team registration status</h2>
          <div className="flex min-w-0 flex-wrap gap-2">
            <select aria-label="Filter entries by tournament" className="max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={reviewTournamentId} onChange={event => setReviewTournamentId(event.target.value)}>
              <option value="">All tournaments</option>
              {tournaments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <select aria-label="Filter entries by registration status" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={status} onChange={event => setStatus(event.target.value)}>
              <option value="all">All registration statuses</option>
              {Object.entries(registrationStatuses).filter(([key]) => key === "approved" || key === "removed" || entries.some(entry => entry.status === key)).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </div>
        </div>
        {!filtered.length && <p className="p-5 text-sm text-slate-600">{entries.length ? "No team entries match these filters." : "No registrations submitted yet."}</p>}
        <Paginated count={filtered.length} filters={[reviewTournamentId, status]}>{(start, end) => (<>
          {[...filtered].reverse().slice(start, end).map(entry => <div key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm">
            <div>
              <p className="font-semibold text-slate-950">{entry.athleteName}</p>
              <p className="text-sm text-slate-600">{tournaments.find(item => (item.registrationName ?? item.name) === entry.tournament)?.name ?? entry.tournament} · {divisionLabel(entry)}</p>
              {entry.remarks && <p className="mt-1 text-sm text-slate-700">Official’s note: {entry.remarks}</p>}
            </div>
            <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (entry.status === "approved" ? "bg-emerald-50 text-emerald-800" : entry.status === "rejected" || entry.status === "removed" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-800")}>
              {registrationStatuses[entry.status]}
            </span>
          </div>)}
        </>)}</Paginated>
      </section>
    </> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">A verified team affiliation is needed to submit and track registrations.</p>}
  </div>;
}
