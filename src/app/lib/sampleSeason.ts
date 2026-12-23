import type { Tournament } from "../components/TournamentDialog"
import type { Athlete } from "./rosters"
import { athleteAge } from "./athleteProfiles"
import { participation, registrationDivision, type Registration } from "./registrations"
import { mockTeams } from "./teams"

import { suggestedWindow } from "./tournamentTiming"

export const athleteDemoAccount = { name: "Pedro Santos", email: "p.santos@tkdv.ph" }
export const seasonOfficial = "Elena Navarro"

type Division = Tournament["divisions"][number]
const divisions = {
  lightweight: { id: "lightweight", event: "Kyorugi", age: "Senior (18–30)", gender: "Male", belt: "Red Belt", weight: "Above 63 kg to 68 kg" },
  junior: { id: "junior", event: "Kyorugi", age: "Junior (15–17)", gender: "Female", belt: "Red Belt", weight: "Above 42 kg to 44 kg" },
  cadet: { id: "cadet", event: "Kyorugi", age: "Cadet (12–14)", gender: "Male", belt: "Blue Belt", weight: "Above 41 kg to 45 kg" },
  featherweight: { id: "featherweight", event: "Kyorugi", age: "Senior (18–30)", gender: "Female", belt: "1st Dan Black Belt", weight: "Above 53 kg to 57 kg" },
  forms: { id: "forms", event: "Poomsae", age: "Senior (18–30)", gender: "Female", belt: "1st Dan Black Belt", weight: "" },
} satisfies Record<string, Division>

// One stable roster identity per athlete, independent of entry numbers and draw order.
type Competitor = [id: number, name: string, birthdate: string, kg: number, division: keyof typeof divisions]
const clubs: Record<number, Competitor[]> = {
  1: [
    [11, athleteDemoAccount.name, "2004-03-14", 66.4, "lightweight"],
    [104, "Ana Cruz", "2010-05-18", 43.5, "junior"],
    [105, "Joaquin Abad", "2013-07-09", 43.8, "cadet"],
    [106, "Pia Reyes", "2003-02-12", 56.2, "featherweight"],
    [107, "Liza Mendoza", "2005-08-26", 52.6, "forms"],
  ],
  2: [
    [201, "Jose Mendoza", "2002-04-08", 67.3, "lightweight"],
    [202, "Iris Garcia", "2011-06-21", 42.8, "junior"],
    [203, "Ken Bautista", "2014-02-03", 42.5, "cadet"],
    [204, "Paula Cruz", "2005-09-15", 54.8, "featherweight"],
    [205, "Camille Tan", "2004-07-11", 55.2, "forms"],
  ],
  3: [
    [301, "Enzo Villanueva", "2006-08-19", 64.9, "lightweight"],
    [302, "Natalia Flores", "2010-03-24", 43.7, "junior"],
    [303, "Matteo Uy", "2013-04-25", 44.2, "cadet"],
    [304, "Clara Lim", "2003-05-30", 56.5, "featherweight"],
    [305, "Sheila Reyes", "2001-02-06", 57.3, "forms"],
  ],
  4: [
    [401, "Carlo Reyes", "2005-01-29", 67.7, "lightweight"],
    [402, "Kaye Mendoza", "2009-07-15", 43.1, "junior"],
    [403, "Dan Valdez", "2012-09-08", 42.9, "cadet"],
    [404, "Luisa Diaz", "2004-06-23", 55.3, "featherweight"],
    [405, "Angela Flores", "2007-04-04", 51.8, "forms"],
  ],
  5: [
    [501, "Andre Flores", "2003-09-02", 65.2, "lightweight"],
    [502, "Sofia Mendoza", "2011-08-13", 43.9, "junior"],
    [503, "Diego Ramos", "2014-03-31", 43.4, "cadet"],
    [504, "Isabel Santos", "2007-02-20", 54.2, "featherweight"],
    [505, "Mika Santos", "2002-06-05", 58.3, "forms"],
  ],
  6: [
    [601, "Ramon Torres", "2001-06-17", 66.8, "lightweight"],
    [602, "Lea Ramos", "2009-04-14", 42.6, "junior"],
    [603, "Noah Lim", "2012-05-20", 44.6, "cadet"],
    [604, "Rita Dizon", "2006-01-13", 56.7, "featherweight"],
    [605, "Bea Navarro", "2005-07-28", 54.4, "forms"],
  ],
}

export function seasonRoster(teamId: number): Athlete[] {
  return (clubs[teamId] ?? []).map(([id, name, birthdate, kg, category]) => {
    const { gender, event, age, belt, weight } = divisions[category]
    return {
      id, athleteId: "ATH-" + String(id).padStart(3, "0"), name, birthdate, weightKg: String(kg),
      gender, ageCategory: age.split(" ")[0], division: event, belt, weight: weight || "Open",
      status: "Active", tournaments: 0,
    }
  })
}

function tournament(id: string, name: string, date: string, venue: string, status: Tournament["status"],
  categories = Object.values(divisions)): Tournament {
  return {
    id, name, date, endDate: date, venue, organizer: seasonOfficial, status, divisions: categories,
    ...suggestedWindow(date),
    ...(id === "pili-2026" && { registrationDeadline: "2026-12-19T23:59" }),
    startsAt: "09:00", endsAt: "17:00", assignedOfficials: seasonOfficial,
    assignedResources: "Two competition areas, electronic scoring and medical station",
    teams: 0, athletes: 0,
  }
}

const events = [
  tournament("pili-2026", "CamSur Year-End Taekwondo Cup", "2026-12-27", "CamSur Sports Complex, Pili", "Registration Closed"),
  tournament("naga-2027", "Naga City New Year Invitational", "2027-01-24", "Naga City Coliseum", "Registration Open"),
  tournament("daet-2027", "Camarines Norte Junior and Cadet Cup", "2027-02-20", "Provincial Capitol Gymnasium, Daet", "Upcoming", [divisions.junior, divisions.cadet]),
  tournament("legazpi-2026", "Bicol Interclub Championships", "2026-11-22", "Legazpi City Convention Center", "Completed"),
  tournament("sorsogon-2026", "Sorsogon Taekwondo Open", "2026-10-18", "Provincial Gymnasium, Sorsogon City", "Completed"),
]

export const seasonRegistrations: Registration[] = []
for (const event of events) {
  if (event.status === "Upcoming") continue
  const open = event.status === "Registration Open"
  for (const team of mockTeams) {
    for (const athlete of seasonRoster(team.id)) {
      const division = event.divisions.find(item => item.event === athlete.division && item.gender === athlete.gender &&
        item.age.startsWith(athlete.ageCategory) && item.belt === athlete.belt)
      if (!division) continue
      // Leave room for coaches to enter more competitors in January.
      if (open && ![11, 104, 201, 202, 204, 301, 303, 305, 403, 404, 502, 505, 601, 605].includes(athlete.id)) continue
      if (event.id === "pili-2026" && [105, 204, 302, 405, 501].includes(athlete.id)) continue
      if (event.id === "sorsogon-2026" && [106, 203, 305, 401, 602].includes(athlete.id)) continue
      const pending = open && [104, 201, 303, 505, 601].includes(athlete.id)
      const rejected = open && athlete.id === 404
      const submitted = new Date(open ? "2026-12-12T02:00:00Z" : event.date + "T02:00:00Z")
      submitted.setUTCDate(submitted.getUTCDate() + team.id - (open ? 0 : 18))
      submitted.setUTCMinutes(athlete.id % 60)
      seasonRegistrations.push({
        id: 10001 + seasonRegistrations.length, tournament: event.name, athleteId: athlete.athleteId,
        athleteName: athlete.name, age: athleteAge(athlete.birthdate!, event.date)!, team: team.name,
        coach: team.headCoach.name, belt: athlete.belt, division: registrationDivision(division),
        weight: division.weight || "N/A", submittedAt: submitted.toISOString(),
        status: pending ? "pending" : rejected ? "rejected" : "approved",
        ...(!pending && { reviewedBy: seasonOfficial, reviewedAt: new Date(submitted.getTime() + 86400000).toISOString() }),
        ...(rejected && { remarks: "Athlete withdrew before the registration review." }),
      })
    }
  }
}

export const seasonTournaments = events.map(event => participation(event, seasonRegistrations))
