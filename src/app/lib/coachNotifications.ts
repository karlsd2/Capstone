import { readBeltRecords } from "./beltPromotions";
import type { CoachApplication } from "./coachApplications";
import { publishedScheduleKey, readScheduleData, type PublishedSchedule } from "./matchSchedule";
import { readPublishedRankings } from "./publishedRankings";
import { teamPublishedResults } from "./publishedResults";
import { readTournamentRegistrations } from "./registrations";
import { requestsForTeam } from "./rosters";
import type { Team } from "./teams";
import type { Tournament } from "../components/TournamentDialog";

export interface CoachNotification {
  id: string;
  title: string;
  detail: string;
  date?: string;
  view: "coach-profile" | "join-requests" | "registrations" | "schedules" | "results" | "rankings" | "promotions";
  tournamentId?: string;
}

const readKey = (email: string) => "tkd-coach-notifications-read:" + email;

export function readCoachNotificationIds(email: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(readKey(email)) ?? "[]");
    return Array.isArray(value) ? value.filter(id => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function markCoachNotificationsRead(email: string, ids: string[]) {
  const next = [...new Set([...readCoachNotificationIds(email), ...ids])];
  localStorage.setItem(readKey(email), JSON.stringify(next));
}

export function coachNotifications(application: CoachApplication | undefined, team: Team | undefined, tournaments: Tournament[]) {
  const items: CoachNotification[] = [];
  if (application && application.status !== "Pending Verification") {
    items.push({
      id: JSON.stringify(["account", application.id, application.status, application.updatedAt]),
      title: "Coach account · " + application.status,
      detail: application.notification || "View the latest status of your coach application.",
      date: application.updatedAt, view: "coach-profile",
    });
  }
  if (team) {
    for (const request of requestsForTeam(team.id).filter(item => item.status === "Pending")) {
      items.push({ id: JSON.stringify(["join", team.id, request.id]), title: "New roster request",
        detail: request.name + " requested to join " + team.name + ".", date: request.requestDate, view: "join-requests" });
    }
    const entries = readTournamentRegistrations().filter(entry => entry.team === team.name);
    for (const entry of entries) {
      const tournament = tournaments.find(item => (item.registrationName ?? item.name) === entry.tournament);
      const status = entry.status === "approved" ? "confirmed" : entry.status === "correction_needed" ? "needs correction" : entry.status;
      items.push({
        id: JSON.stringify(["registration", entry.id, entry.status, entry.reviewedAt ?? entry.submittedAt]),
        title: "Registration " + status,
        detail: entry.athleteName + " · " + (tournament?.name ?? entry.tournament) + (entry.remarks ? " · " + entry.remarks : ""),
        date: entry.reviewedAt ?? entry.submittedAt, view: "registrations", tournamentId: tournament?.id,
      });
    }
    for (const record of Object.values(readBeltRecords()).filter(item => item.athlete.team === team.name)) {
      for (const application of record.applications) {
        const decision = application.decision;
        if (!decision) continue;
        items.push({ id: JSON.stringify(["promotion", record.athlete.key, application.submitted.at, decision.at]),
          title: decision.approved ? "Belt promotion approved" : "Belt promotion declined",
          detail: record.athlete.name + " · " + application.target, date: decision.at, view: "promotions" });
      }
    }
    const schedules = readScheduleData<PublishedSchedule>(publishedScheduleKey);
    for (const event of tournaments) {
      const schedule = schedules[event.id];
      if (!schedule?.activities.length ||
        !entries.some(entry => entry.status === "approved" && entry.tournament === (event.registrationName ?? event.name))) continue;
      items.push({ id: JSON.stringify(["schedule", team.id, event.id, schedule.publishedAt]),
        title: "Match schedule published", detail: event.name, date: schedule.publishedAt, view: "schedules", tournamentId: event.id });
    }
    for (const event of teamPublishedResults(team.name)) {
      items.push({ id: JSON.stringify(["results", team.id, event.id, event.publishedAt]),
        title: "Competition results published", detail: tournaments.find(item => item.id === event.id)?.name ?? event.tournament,
        date: event.publishedAt, view: "results" });
    }
    const rankings = readPublishedRankings();
    if (rankings && (rankings.teams.some(item => item.team === team.name) || rankings.awards.some(item => item.team === team.name))) {
      items.push({ id: JSON.stringify(["rankings", team.id, rankings.publishedAt]),
        title: "Regional rankings published", detail: "View the published standings for " + team.name + ".",
        date: rankings.publishedAt, view: "rankings" });
    }
  }
  const timestamp = (date?: string) => Date.parse(date?.replace(" · ", " ") ?? "") || 0;
  return items.sort((a, b) => timestamp(b.date) - timestamp(a.date));
}
