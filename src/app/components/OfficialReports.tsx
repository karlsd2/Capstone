import { useState, type ReactNode } from "react";
import { Paginated } from "./Paginated";
import { Download } from "lucide-react";
import { systemName } from "./Brand";
import type { MedalWeights, ResultBook } from "../lib/competitionResults";
import type { TournamentDrawSettings } from "../lib/competitionDraw";
import { draftScheduleKey, readScheduleData, type ScheduleDraft } from "../lib/matchSchedule";
import { encodeReportCsv, officialReport, registrationStatuses } from "../lib/officialReports";
import { divisionLabel, type Registration } from "../lib/registrations";
import type { Tournament } from "./TournamentDialog";

const input = "mt-1 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal";
const openReportDatePickerFromIcon = (event: React.MouseEvent<HTMLInputElement>) => {
  const input = event.currentTarget as HTMLInputElement & { showPicker?: () => void };
  const bounds = input.getBoundingClientRect();
  if (event.clientX - bounds.left <= 48) input.showPicker?.();
};
export function OfficialReports({ initialTournament, tournaments, registrations, books, drawSettings, weights, onPublish }: {
  initialTournament: string;
  tournaments: Tournament[];
  registrations: Registration[];
  books: Record<string, ResultBook>;
  drawSettings: Record<string, TournamentDrawSettings>;
  weights: MedalWeights;
  onPublish?: (scopeKey: string, payload: Record<string, unknown>) => void;
}) {
  const [drafts] = useState(() => readScheduleData<ScheduleDraft>(draftScheduleKey));
  const emptyFilters = { from: "", to: "", tournament: "", division: "" };
  const [filters, updateFilters] = useState({ ...emptyFilters, tournament: initialTournament });
  function setFilters(next: typeof filters) {
    updateFilters(next);
    setNotice("");
  }
  const [detail, setDetail] = useState<"tournaments" | "divisions" | "medals" | "rankings">("tournaments");
  const [exportType, setExportType] = useState("Tournament summary");
  const [notice, setNotice] = useState("");
  const report = officialReport(tournaments, registrations, books, drafts, drawSettings, weights, filters);
  const invalidDates = Boolean(filters.from && filters.to && filters.from > filters.to);
  const tournamentHeadings = ["Tournament", "Start", "End", "Registrations", "Registered", "Registered teams", "Scheduled", "Recorded", "Status"];
  const tournamentRows = report.tournamentRows.map((row) =>
    [row.name, row.date, row.endDate, row.registrations, row.approved, row.teams, row.scheduled, row.recorded, row.status]);
  const rankingHeadings = ["Discipline", "Division", "Rank", "Athlete", "Team", "Active points"];
  const rankingRows = report.rankings.map((row) => [row.discipline, row.division, row.rank, row.name, row.team, row.points.toFixed(2)]);
  const medalHeadings = ["Rank", "Team", "Gold", "Silver", "Bronze", "Total", "Weighted points"];
  const medalRows = report.medals.map((row, index) => [index + 1, row.team, row.gold, row.silver, row.bronze, row.total, row.points.toFixed(2)]);
  const participantHeadings = ["Tournament", "Athlete", "Team", "Division", "Belt"];
  const participantRows = (items: typeof report.scopedEntries) => items.map(({ tournament, entry }) =>
    [tournament, entry.athleteName, entry.team, divisionLabel(entry), entry.belt]);
  const divisionHeadings = ["Division", "Registrations", "Registered", "Scheduled", "Recorded"];
  const divisionRows = report.byDivision.map(row => [row.division, row.registrations, row.approved, row.scheduled, row.recorded]);
  const exportNames = { tournaments: "Tournament summary", divisions: "Division summary", medals: "Medal tally", rankings: "Placement rankings" };
  const exports: Record<string, (string | number)[][]> = {
    "Tournament summary": [tournamentHeadings, ...tournamentRows],
    "Division summary": [divisionHeadings, ...divisionRows],
    "Registered participants": [participantHeadings, ...participantRows(report.approved)],
    "Registration audit": [[...participantHeadings, "Status", "Submitted", "Official", "Remarks"],
      ...participantRows(report.scopedEntries).map((row, index) => {
        const { entry } = report.scopedEntries[index];
        return [...row, registrationStatuses[entry.status], entry.submittedAt, entry.reviewedBy ?? "", entry.remarks ?? ""];
      })],
    "Recorded results": [["Tournament", "Activity", "Division", "Date", "Competitors", "Score", "Winner", "Method", "Recorded by", "Recorded at"], ...report.results],
    "Medal tally": [medalHeadings, ...medalRows],
    "Placement rankings": [rankingHeadings, ...rankingRows],
  };

  function download() {
    const csv = encodeReportCsv(exports[exportType]);
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${systemName}-${exportType.toLowerCase().replace(/ /g, "-")}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(`Download requested for ${exportType.toLowerCase()}.`);
  }

  return (
    <div className="official-reports space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-zinc-900">Reports &amp; Analytics</h1>
        <p className="mt-1 text-sm text-zinc-600">Review participation and competition progress, then download the filtered records.</p>
      </header>
      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm font-medium">Tournament
            <select className={input} value={filters.tournament} onChange={(event) =>
              setFilters({ ...filters, tournament: event.target.value, division: "" })}>
              <option value="">All tournaments</option>
              {report.tournaments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Division
            <select className={input} value={filters.division} onChange={(event) => setFilters({ ...filters, division: event.target.value })}>
              <option value="">All divisions</option>
              {filters.division && !report.availableDivisions.includes(filters.division) && <option>{filters.division}</option>}
              {report.availableDivisions.map((division) => <option key={division}>{division}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Tournament dates from
            <input className={input} type="date" value={filters.from} max={filters.to || undefined} onClick={openReportDatePickerFromIcon}
              onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
          </label>
          <label className="text-sm font-medium">Tournament dates through
            <input className={input} type="date" value={filters.to} min={filters.from || undefined} onClick={openReportDatePickerFromIcon}
              onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-zinc-600">Dates include any tournament that overlaps the selected range.</p>
          <button className="py-1 text-sm font-semibold text-blue-700 hover:underline disabled:text-zinc-400"
            disabled={!Object.values(filters).some(Boolean)} onClick={() => setFilters(emptyFilters)}>Clear filters</button>
        </div>
        {invalidDates && <p role="alert" className="text-sm text-red-700">The end date must be on or after the start date.</p>}
      </section>
      {!invalidDates && <>
        <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="font-semibold text-zinc-900">Download filtered records</h2>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-0 max-w-full text-sm font-medium">Report type
              <select className={input} value={exportType} onChange={(event) => { setExportType(event.target.value); setNotice(""); }}>
                {Object.keys(exports).map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
            <button type="button" disabled={exports[exportType].length < 2} onClick={download}
              className="flex items-center gap-2 rounded-lg role-primary-bg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              <Download className="size-4" /> Download CSV ({exports[exportType].length - 1} rows)
            </button>
            {onPublish && <button type="button" disabled={exports[exportType].length < 2} onClick={() => {
              const scope = ["reports", filters.tournament || "all", filters.from || "all", filters.to || "all", filters.division || "all"].join(":");
              onPublish(scope, { report, filters, reportType: exportType, publishedAt: new Date().toISOString() });
              setNotice("Report snapshot published for authorized viewers.");
            }} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-gray-50 disabled:opacity-50">
              Publish report snapshot
            </button>}
          </div>
          {exports[exportType].length < 2 && <p className="text-sm text-zinc-500">No matching records to download for this report.</p>}
          {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
        </section>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([["Registrations", report.scopedEntries.length], ["Registered entries", report.approved.length],
            ["Results recorded", `${report.recorded} of ${report.scheduled}`],
            ["Medals awarded", report.medals.reduce((sum, row) => sum + row.total, 0)]] as const).map(([label, value]) => (
            <div key={label} className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-sm text-zinc-600">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900">{value}</p>
            </div>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Breakdown title="Registration status" rows={report.byStatus.map(({ label, count }) => ({ label, count }))} />
          <Breakdown key={JSON.stringify(filters)} title="Registration submissions by month" rows={report.byMonth.map(({ month, registrations }) =>
            ({ label: month, count: registrations }))} />
        </div>
        <section key={JSON.stringify(filters)} className="rounded-xl border border-gray-200 bg-white">
          <div className="flex flex-wrap gap-2 p-4" role="group" aria-label="Report detail">
            {([["tournaments", "Tournaments"], ["divisions", "Divisions"], ["medals", "Medal tally"], ["rankings", "Placement rankings"]] as const)
              .map(([key, label]) => <button type="button" key={key} aria-pressed={detail === key} onClick={() => { setDetail(key); setExportType(exportNames[key]); setNotice(""); }}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${detail === key ? "role-primary-soft role-primary-text" : "text-zinc-600 hover:bg-gray-50"}`}>{label}</button>)}
          </div>
          {detail === "tournaments" && <ReportTable headings={tournamentHeadings} rows={tournamentRows} />}
          {detail === "divisions" && <ReportTable headings={divisionHeadings} rows={divisionRows} />}
          {detail === "medals" && <ReportTable headings={medalHeadings} rows={medalRows} />}
          {detail === "rankings" && <>
            <p className="px-4 pb-3 text-sm text-zinc-600">Active points from completed tournaments in the current selection.</p>
            <ReportTable headings={rankingHeadings} rows={rankingRows} />
          </>}
        </section>

      </>}
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return <section className="rounded-xl border border-gray-200 bg-white p-5">
    <h2 className="font-semibold text-zinc-900">{title}</h2>
    {rows.length ? <Paginated count={rows.length}>{(start, end) => (
      <ul className="mt-3 space-y-2">{rows.slice(start, end).map(({ label, count }) =>
      <li key={label} className="grid grid-cols-[minmax(100px,auto)_1fr_3ch] items-center gap-3 text-sm">
        <span>{label}</span><span aria-hidden="true" className="h-2 rounded-full bg-gray-100">
          <span className="block h-full rounded-full role-primary-bg" style={{ width: `${100 * count / max}%` }} />
        </span><span className="text-right tabular-nums">{count}</span>
      </li>)}</ul>
    )}</Paginated> : <p className="mt-3 text-sm text-zinc-500">No registrations in this selection.</p>}
  </section>;
}

function ReportTable({ headings, rows }: { headings: string[]; rows: ReactNode[][] }) {
  return <Paginated count={rows.length} filters={[headings]}>{(start, end) => (
    <div className="overflow-x-auto">
      <table className="competition-activity-table w-full text-left text-sm">
        <thead className="bg-gray-50 text-xs text-zinc-600"><tr>{headings.map((heading) =>
          <th scope="col" key={heading} className="px-4 py-3">{heading}</th>)}</tr></thead>
        <tbody className="divide-y divide-gray-100">
          {rows.slice(start, end).map((row, index) => <tr key={index}>{row.map((cell, column) =>
            <td key={headings[column]} data-label={headings[column]} className="px-4 py-3">{cell}</td>)}</tr>)}
          {!rows.length && <tr><td colSpan={headings.length} className="px-4 py-5 text-zinc-500">No records for these filters.</td></tr>}
        </tbody>
      </table>
    </div>
  )}</Paginated>;
}
