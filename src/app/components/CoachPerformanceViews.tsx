import { useState } from "react";
import { Paginated } from "./Paginated";
import { readPublishedRankings } from "../lib/publishedRankings";
import { teamPublishedResults, type PublishedOutcome, type PublishedPlacement } from "../lib/publishedResults";
import { useTournamentCatalog } from "../lib/tournamentCatalog";
import { coachCompetitionHeading } from "./CoachCompetitionPages";
import { RankingBoard } from "./RankingBoard";
import { logoUrl, systemName } from "./Brand";

type TeamPublications = ReturnType<typeof teamPublishedResults>;
type TeamOutcome = PublishedOutcome & { tournament: string; key: string };
const field = "mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal";
const panel = "rounded-2xl border border-slate-200 bg-white p-5";
const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-PH", { dateStyle: "medium" });
const athleteKey = (row: { athlete: string; athleteId?: string }) => row.athleteId || row.athlete.trim().toLowerCase();

function useTeamPublications(team: string) {
  const { tournaments } = useTournamentCatalog();
  return teamPublishedResults(team).map(event => ({
    ...event, tournament: tournaments.find(item => item.id === event.id)?.name ?? event.tournament,
  })).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

function outcomesFor(events: TeamPublications): TeamOutcome[] {
  return events.flatMap(event => event.outcomes.map(row => ({
    ...row, tournament: event.tournament, key: JSON.stringify([event.id, row.activity, athleteKey(row)]),
  }))).sort((a, b) => b.date.localeCompare(a.date));
}

function PerformanceHeading({ title, detail }: { title: string; detail: string }) {
  return <header className={coachCompetitionHeading}>
    <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
    <p className="mt-1 text-sm text-slate-600">{detail}</p>
  </header>;
}

function TournamentFilter({ events, value, onChange }: {
  events: TeamPublications; value: string; onChange: (id: string) => void;
}) {
  return <label className="min-w-0 flex-1 text-sm font-semibold text-slate-800">Tournament
    <select className={field} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">All tournaments</option>
      {events.map(event => <option key={event.id} value={event.id}>{event.tournament}</option>)}
    </select>
  </label>;
}

function metrics(outcomes: PublishedOutcome[], placements: PublishedPlacement[]) {
  const wins = outcomes.filter(row => row.event === "Kyorugi" && row.won).length;
  const losses = outcomes.filter(row => row.event === "Kyorugi" && !row.won).length;
  const scores = outcomes.flatMap(row => row.event === "Poomsae" ? [row.score] : []);
  const medals = [1, 2, 3].map(place => placements.filter(row => row.place === place).length);
  return {
    wins, losses, scores, medals, points: placements.reduce((sum, row) => sum + row.points, 0),
    winRate: wins + losses ? Math.round(100 * wins / (wins + losses)) + "%" : "—",
    averageScore: scores.length ? (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(2) : "—",
  };
}

export function TeamResultList({ rows }: { rows: TeamOutcome[] }) {
  if (!rows.length) return <p className={panel + " text-sm text-slate-600"}>No published outcomes match this selection.</p>;
  return <Paginated count={rows.length}>{(start, end) => (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {rows.slice(start, end).map(row => <li key={row.key} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="font-semibold text-slate-950">{row.athlete}</p>
          <p className="mt-1 text-slate-600">{row.tournament} · {row.division}</p>
          <p className="mt-1 text-xs text-slate-600">{row.date} · {row.activity} · {row.round}</p>
          {row.event === "Kyorugi" && <p className="mt-1 text-xs text-slate-600">Opponent: {row.opponent} · {row.method}</p>}
        </div>
        <span className={"rounded-full px-3 py-1 text-xs font-semibold tabular-nums " +
          (row.event === "Poomsae" ? "bg-slate-100 text-slate-800" : row.won ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}>
          {row.event === "Poomsae" ? "Score " + row.score.toFixed(2) : (row.won ? "Win · " : "Loss · ") + row.scores.join("–")}
        </span>
      </li>)}
    </ul>
  )}</Paginated>;
}

export function useTeamResultRows(team: string) {
  return outcomesFor(useTeamPublications(team));
}

export function CoachResults({ team }: { team: string }) {
  const events = useTeamPublications(team);
  const [tournament, setTournament] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [query, setQuery] = useState("");
  const selected = events.filter(event => !tournament || event.id === tournament);
  const matches = (row: PublishedOutcome | PublishedPlacement) => (!discipline || row.discipline === discipline) &&
    (row.athlete + " " + row.division).toLowerCase().includes(query.trim().toLowerCase());
  const rows = outcomesFor(selected).filter(matches);
  const placements = selected.flatMap(event => event.placements.filter(matches).map(row => ({ ...row, event })));
  return <div className="space-y-5">
    <PerformanceHeading title="Published Results" detail={team + " · Official match outcomes, Poomsae scores, and placements"} />
    {!events.length ? <p className={panel + " text-sm text-slate-600"}>No results have been published for this team.</p> : <>
      <div className={panel + " grid gap-3 md:grid-cols-3"}>
        <TournamentFilter events={events} value={tournament} onChange={setTournament} />
        <label className="text-sm font-semibold">Discipline
          <select className={field} value={discipline} onChange={event => setDiscipline(event.target.value)}>
            <option value="">All disciplines</option>
            <option>Kyorugi</option><option>Recognized Poomsae</option><option>Freestyle Poomsae</option>
          </select>
        </label>
        <label className="text-sm font-semibold">Search
          <input className={field} value={query} type="search" onChange={event => setQuery(event.target.value)} placeholder="Athlete or division" />
        </label>
      </div>
      <TeamResultList key={JSON.stringify([tournament, discipline, query])} rows={rows} />
      <section className={panel}>
        <h2 className="font-semibold text-slate-950">Confirmed placements</h2>
        {!placements.length ? <p className="mt-2 text-sm text-slate-600">No placements have been published for this selection.</p> :
          <Paginated count={placements.length} filters={[query, tournament, discipline]}>{(start, end) => (
            <ul className="mt-3 divide-y divide-slate-100">
              {placements.slice(start, end).map(row => <li key={JSON.stringify([row.event.id, row.division, athleteKey(row)])} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                <span><strong>{row.athlete}</strong><span className="block text-slate-600">{row.event.tournament} · {row.division}</span></span>
                <span className="font-semibold tabular-nums text-emerald-800">Place {row.place} · {row.points.toFixed(2)} points earned</span>
              </li>)}
            </ul>
          )}</Paginated>}
      </section>
    </>}
  </div>;
}

export function CoachRankings({ team }: { team: string }) {
  const snapshot = readPublishedRankings();
  const standing = snapshot?.teams.find(row => row.team === team);
  return <div className="space-y-5">
    <PerformanceHeading title="Published Rankings" detail={team + (snapshot ? " · Published " + dateLabel(snapshot.publishedAt) : "")} />
    {snapshot ? <>
      {standing && <section aria-label="Published team standing" className={panel + " grid grid-cols-2 gap-4 sm:grid-cols-5"}>
        {[["Regional team rank", "#" + standing.rank], ["Medal points", standing.points.toFixed(2)], ["Gold", standing.gold], ["Silver", standing.silver], ["Bronze", standing.bronze]]
          .map(([label, value]) => <div key={label}>
            <p className="text-sm text-slate-600">{label}</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-slate-950">{value}</p>
          </div>)}
      </section>}
      <RankingBoard snapshot={snapshot} team={team} />
    </> : <p className={panel + " text-sm text-slate-600"}>The official has not published regional rankings yet.</p>}
  </div>;
}

export function CoachTeamAnalytics({ team }: { team: string }) {
  const events = useTeamPublications(team);
  const [tournament, setTournament] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [athlete, setAthlete] = useState("");
  const [printError, setPrintError] = useState("");
  const selected = events.filter(event => !tournament || event.id === tournament);
  const byDiscipline = (row: PublishedOutcome | PublishedPlacement) => !discipline || row.discipline === discipline;
  const allOutcomes = outcomesFor(selected).filter(byDiscipline);
  const allPlacements = selected.flatMap(event => event.placements).filter(byDiscipline);
  const names = new Map([...allOutcomes, ...allPlacements].map(row => [athleteKey(row), row.athlete]));
  const selectedAthlete = names.has(athlete) ? athlete : "";
  const matches = (row: PublishedOutcome | PublishedPlacement) => !selectedAthlete || athleteKey(row) === selectedAthlete;
  const outcomes = allOutcomes.filter(matches);
  const placements = allPlacements.filter(matches);
  const summary = metrics(outcomes, placements);
  const byAthlete = [...names].filter(([id]) => !selectedAthlete || id === selectedAthlete)
    .map(([id, name]) => ({ id, name, ...metrics(outcomes.filter(row => athleteKey(row) === id), placements.filter(row => athleteKey(row) === id)) }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  const medalTotal = (counts: number[]) => counts.reduce((sum, count) => sum + count, 0);
  const byTournament = selected.map(event => {
    const eventPlacements = event.placements.filter(row => byDiscipline(row) && matches(row));
    const participants = new Set(event.outcomes.filter(row => byDiscipline(row) && matches(row)).map(athleteKey)).size;
    return { id: event.id, name: event.tournament, participants, medals: eventPlacements.filter(row => row.place <= 3).length };
  }).filter(event => event.participants || event.medals);
  const maxMedals = Math.max(1, ...byTournament.map(event => event.medals));
  const headers = ["Athlete", "Kyorugi W–L", "Win rate", "Poomsae average", "Medals", "Placement points"];
  const summaryCards = [
    ["Athletes with results", byAthlete.length], ["Medals", medalTotal(summary.medals)],
    ["Kyorugi win rate", summary.winRate], ["Average Poomsae score", summary.averageScore],
  ];
  const athleteCells = (row: typeof byAthlete[number]) =>
    [row.name, row.wins + "–" + row.losses, row.winRate, row.averageScore, medalTotal(row.medals), row.points.toFixed(2)];

  function printReport() {
    const report = window.open("", "_blank", "width=900,height=720");
    if (!report) {
      setPrintError("Allow pop-ups to open the printable report.");
      return;
    }
    report.opener = null;
    const { document } = report;
    document.title = team + " · Team Analytics · " + systemName;
    const logo = document.createElement("img");
    logo.src = new URL(logoUrl, window.location.href).href;
    logo.alt = systemName;
    logo.height = 64;
    const heading = document.createElement("h1");
    heading.textContent = document.title;
    const detail = document.createElement("p");
    detail.textContent = [selected.find(event => event.id === tournament)?.tournament ?? "All tournaments",
      discipline || "All disciplines", names.get(selectedAthlete) ?? "All athletes"].join(" · ");
    const summaryLine = document.createElement("p");
    summaryLine.textContent = summaryCards.map(([label, value]) => label + ": " + value).join(" · ");
    const table = document.createElement("table");
    table.cellPadding = "8";
    for (const row of [headers, ...byAthlete.map(athleteCells)]) {
      const line = table.insertRow();
      for (const value of row) line.insertCell().textContent = String(value);
    }
    document.body.append(logo, heading, detail, summaryLine, table);
    report.focus();
    logo.decode().catch(() => {}).then(() => {
      if (!report.closed) report.print();
    });
    setPrintError("");
  }

  return <div className="space-y-5">
    <PerformanceHeading title="Team Analytics" detail={team + " · Performance from published competition results"} />
    {!events.length ? <p className={panel + " text-sm text-slate-600"}>Team analytics will appear once the official publishes results for this team.</p> : <>
      <section className={panel + " grid items-end gap-3 lg:grid-cols-4"}>
        <TournamentFilter events={events} value={tournament} onChange={value => { setTournament(value); setAthlete(""); }} />
        <label className="text-sm font-semibold">Discipline
          <select className={field} value={discipline} onChange={event => { setDiscipline(event.target.value); setAthlete(""); }}>
            <option value="">All disciplines</option>
            <option>Kyorugi</option><option>Recognized Poomsae</option><option>Freestyle Poomsae</option>
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">Athlete
          <select className={field} value={selectedAthlete} onChange={event => setAthlete(event.target.value)}>
            <option value="">All athletes</option>
            {[...names].sort(([, first], [, second]) => first.localeCompare(second)).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <button type="button" disabled={!byAthlete.length} onClick={printReport}
          className="rounded-lg role-primary-bg role-primary-bg-hover px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Print / Save as PDF</button>
        {printError && <p role="alert" className="text-sm text-red-700 lg:col-span-4">{printError}</p>}
      </section>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map(([label, value]) => <div key={label} className={panel}>
          <dt className="text-sm text-slate-600">{label}</dt><dd className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{value}</dd>
        </div>)}
      </dl>
      <section className={panel}>
        <h2 className="font-semibold text-slate-950">Medals by type</h2>
        <dl className="mt-4 grid grid-cols-3 gap-3">
          {["Gold", "Silver", "Bronze"].map((label, index) => <div key={label} className="rounded-lg bg-slate-50 p-3">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums text-slate-950">{summary.medals[index]}</dd>
          </div>)}
        </dl>
      </section>
      {byTournament.length > 0 && <section className={panel}>
        <h2 className="font-semibold text-slate-950">Performance by tournament</h2>
        <Paginated count={byTournament.length} filters={[tournament, discipline, athlete]}>{(start, end) => (
          <ul className="mt-4 space-y-4">
            {byTournament.slice(start, end).map(event => <li key={event.id}>
              <div className="mb-1.5 flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
                <span className="font-medium text-slate-900">{event.name}</span>
                <span className="tabular-nums text-slate-600">{event.participants} with results · {event.medals} {event.medals === 1 ? "medal" : "medals"}</span>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-emerald-600" style={{ width: (event.medals / maxMedals * 100) + "%" }} />
              </div>
            </li>)}
          </ul>
        )}</Paginated>
      </section>}
      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="p-5">
          <h2 className="font-semibold text-slate-950">Athlete performance</h2>
          <p className="mt-1 text-sm text-slate-600">Placement points are the points earned at the event. Current regional standings appear in Rankings.</p>
        </div>
        <Paginated count={byAthlete.length} filters={[tournament, discipline, athlete]}>{(start, end) => (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-700"><tr>{headers.map(label =>
                <th scope="col" className="whitespace-nowrap px-4 py-3" key={label}>{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {byAthlete.slice(start, end).map(row => <tr key={row.id}>{athleteCells(row).map((value, index) => index === 0 ?
                  <th scope="row" key={index} className="px-4 py-3 font-semibold">{value}</th> :
                  <td className="px-4 py-3 tabular-nums" key={index}>{value}</td>)}</tr>)}
                {!byAthlete.length && <tr><td colSpan={headers.length} className="p-5 text-slate-600">No athlete results match this selection.</td></tr>}
              </tbody>
            </table>
          </div>
        )}</Paginated>
      </section>
    </>}
  </div>;
}
