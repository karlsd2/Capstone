import { CircleHelp } from "lucide-react"
import { Logo } from "./Brand"
import { labels, type UserRole } from "../lib/mockAuth"
import type { Designation } from "../lib/teams"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog"

type Audience = UserRole | "guest" | "access" | "registration" | "application"
type Topic = [title: string, firstStep: string, ...remainingSteps: string[]]

const titles = {
  ...labels,
  guest: "Public portal",
  access: "Account access",
  registration: "Athlete registration",
  application: "Coach application",
}

const workspace: Topic = [
  "Switch workspaces or sign out",
  "Open your initials in the top right. If your account has more than one role, choose Switch Workspace and select the role you need.",
  "Choose Sign out before leaving a shared device.",
]
const join: Topic = [
  "Join a team",
  "Open Team, then Find a Team. Check the club name, location and coaches.",
  "Choose Request to join, then Send request. Track the decision in Join Requests.",
  "After the Head Coach accepts, open My Team to check your affiliation. Your competition and belt progress pages will also become available.",
]
const status: Topic = [
  "Check a coach application",
  "On the sign-in page, select Check coach application. Enter your reference number or email and your application password, then select Check status.",
  "If the status is Requires Correction, read the remarks and choose Edit and resubmit application.",
  "Once a Tournament Official approves your application, sign in with the approved email to access the Coach workspace.",
]
const accounts: Topic = [
  "Create an account",
  "Choose Create athlete account on the public portal or Register as Athlete on the sign-in page. Declare your current belt during registration. After signing up, you can request to join a team.",
  "For coaching access, choose Apply as Coach and keep your application reference number.",
  "A System Administrator grants Tournament Official and administrator access.",
]
const signIn: Topic = [
  "Sign in to the preview",
  "Open Preview accounts on the sign-in page to see the sample emails and default password. Use fictional details and sample files in this browser preview.",
  "Enter the email and password, then choose Sign in. Continue with Google simulates sign-in using the email field without contacting Google.",
  "If you see Choose a workspace, select one of your assigned roles. A pending coach application opens its status page.",
]

const topics: Record<Exclude<Audience, "coach">, Topic[]> = {
  guest: [
    ["Find an event or match",
      "Open Tournaments or Event Calendar to check dates, venues and registration status.",
      "Open Brackets & Schedules for published times, areas and competitors. An area is the ring or mat assigned to an activity.",
      "Choose Brackets for published Kyorugi draws. Poomsae performances appear in the schedule."],
    ["Look up a team or athlete",
      "In Teams, search by club, coach or location and choose View Team.",
      "In Results, search for a competitor to see match outcomes and performance scores. Open Rankings for standings."],
    accounts, status,
  ],
  access: [
    signIn, accounts, status,
    ["Reset a password or resolve blocked access",
      "Choose Forgot password? and enter the account email. Select Get preview code and copy the six digits displayed on screen.",
      "Enter the code and a new sample password of at least eight characters. Save it and sign in again.",
      "If sign-in is suspended, contact a System Administrator to review access."],
    workspace,
  ],
  registration: [
    ["Register with your current belt",
      "Complete Personal Info, then enter your email in Account Info. Use sample details for the preview.",
      "Select your current belt, enter its award date and attach a sample image or PDF. Choose No formal rank yet only if you have no rank.",
      "Set a sample password, review the agreement and choose Create account. Your coach can review the belt after you join a team."],
    join,
  ],
  application: [
    ["Apply for coaching access",
      "Enter sample personal details and coaching credentials. Attach a sample certificate.",
      "Under Team Affiliation, select an existing club to apply as an Assistant Coach, or propose a new team as a Head Coach. Attach an affiliation document.",
      "Complete your account details, review the application and submit it. Keep the reference number to track the decision."],
    ["Choose the right team and designation",
      "Check the existing teams first. Each club has one Head Coach and can have multiple Assistant Coaches.",
      "For a new club, approval of the Head Coach application creates the team. Assistant Coach applications must name an existing team and are added only after official approval."],
    status,
  ],
  athlete: [
    join,
    ["Prepare for a tournament",
      "In My Profile, check your personal information, division and weight. Save any changes.",
      "Check Event Calendar for tournament dates and ask your coach to submit your entry for the correct division.",
      "After publication, open My Results and Ranking to review your performance."],
    ["Track a belt promotion",
      "Open My Belt Progress to review your current grade and eligibility. Ask your coach about any missing belt record.",
      "Your coach submits eligible athletes for an open promotion event. Return here to check the official decision."],
    workspace,
  ],
  official: [
    ["Schedule registration",
      "In Tournaments, select New Tournament or edit an existing event. Set the opening time and deadline in Philippine time. Registration must close before the tournament starts.",
      "To close early, select Close registration early and save. To reopen before the tournament starts, clear that option and extend the deadline. The status updates automatically."],
    ["Prepare a draw",
      "Check the event and divisions in Tournaments. Coach entries are registered immediately. In Athlete Registrations, use Remove entry and give a reason for errors. Rebuild and republish any affected schedule before recording results.",
      "Select Open draw in Tournaments or choose a tournament in Bracket Management. Select a division. For Kyorugi, check at least two entries and review the seed order, which determines starting positions. Select Save bracket.",
      "For Poomsae, check at least one entry. Enter each required form on a separate line in performance order, then select Save performance order."],
    ["Schedule bouts and performances",
      "Open Match Schedule for the same tournament. Set competition hours, available rings or mats and the time needed for each bout or performance.",
      "Choose Create draft schedule. Check the assigned times and areas, then resolve conflicts before selecting Publish schedule.",
      "After editing a published schedule, choose Publish changes so viewers see the update."],
    ["Record results and publish standings",
      "In Competition Results, filter by Ready to record. Complete earlier bouts first if a match is waiting for a winner.",
      "Select Record result. Check the Kyorugi winner or enter the Poomsae score, then choose Confirm and save result.",
      "Select Publish recorded results. Review Medal Tally and publish the standings separately in Rankings."],
    ["Download a tournament report",
      "Open Reports and filter by tournament, division or dates. Use Clear filters to include all tournaments.",
      "Choose a report type and check the row count before selecting Download CSV. The export uses the current filters."],
    ["Verify coaches and team assignments",
      "Open Coaches, filter by Pending and choose View application. Check credentials, designation and team affiliation.",
      "Review the confirmation before approving. A new Head Coach proposal creates a team. Existing-team applications add the coach after approval, with one Head Coach and multiple Assistant Coaches allowed per team.",
      "Include remarks when requesting corrections or rejecting an application."],
    ["Run a belt promotion",
      "In Belt Promotions, enter the event details and choose Create event and open applications.",
      "Review applications submitted by coaches. Check the current grade and eligibility before recording a decision."],
    workspace,
  ],
  admin: [
    ["Create a staff account",
      "Search Accounts for the email first. If it already exists, choose Manage to update the existing account.",
      "Choose Create staff account, enter a fictional name and email, and select only the authorized staff workspaces.",
      "Enter a reason and choose Create account. The preview shows a default password and sends no email."],
    ["Change or suspend access",
      "Read Role permissions, then open Accounts and choose Manage beside the correct email.",
      "Change the staff workspaces as needed. Suspend sign-in across all roles blocks the entire account. Clear it to restore sign-in.",
      "Enter a reason, confirm the change and check Activity log under Account changes."],
    ["Review coach applications",
      "Search Coach verification by applicant, team or reference. Open View application to review credentials and confirm a decision.",
      "Open Activity log and choose Coach verification to review recorded activity."],
    workspace,
  ],
}

function coachTopics(designation?: Designation): Topic[] {
  const competition: Topic = ["Follow a competition",
    "Check dates and divisions in Tournaments. Open Schedules to find published times and mat assignments.",
    "With an assigned team, open Results, Rankings or Team Analytics to review performance."]
  if (!designation) return [
    ["Check your team assignment",
      "Open Coach Profile to check your affiliation.",
      "If your approved team is missing, ask a Tournament Official to check the assignment. Team tools require an assigned club."],
    competition, workspace,
  ]
  return [
    ["Manage your roster",
      designation === "Head Coach"
        ? "In Team Management, open Join Requests and filter by Pending. Check the athlete, choose Accept or Reject and confirm. Edit team details in My Team."
        : "Check My Team and track Join Requests. The Head Coach edits team details and accepts or rejects requests.",
      "Open Athletes and choose View beside a roster member. For an existing belt claim, check the details and choose Verify belt rank or Request correction."],
    ["Register an athlete",
      "Open Registrations and choose an open tournament, a division and an active roster athlete.",
      "Check the age at competition and current belt. Select Register athlete. If an official removes an entry, read the reason in Registrations and register again while registration is open."],
    ["Apply for a belt promotion",
      "In Belt Promotions, choose an open event and an active roster athlete. If the current grade is missing, ask an official to record it.",
      "Review eligibility. For an eligible athlete, enter the target belt and choose Submit for official approval."],
    competition, workspace,
  ]
}

type GuideProps = { audience: "coach"; designation?: Designation } | { audience: Exclude<Audience, "coach"> }

export function UserGuide(props: GuideProps) {
  const { audience } = props
  const title = props.audience === "coach" ? props.designation ?? labels.coach : titles[audience]
  const sections = props.audience === "coach" ? coachTopics(props.designation) : topics[props.audience]
  const dashboard = audience in labels
  const triggerStyle = audience === "guest"
    ? "px-2 py-2 text-xs text-zinc-700 hover:bg-zinc-100"
    : dashboard
      ? "size-9 justify-center text-zinc-600 hover:bg-zinc-100"
      : "px-2 py-2 text-sm text-zinc-700 hover:bg-zinc-100"

  return <Dialog>
    <DialogTrigger type="button" title="User guide"
      className={`flex shrink-0 items-center gap-1.5 rounded-lg font-semibold tracking-normal normal-case ${triggerStyle} ${audience === "access" ? "mx-auto" : ""}`}>
      <CircleHelp aria-hidden="true" className={dashboard ? "size-5" : "size-4"} />
      <span className={dashboard ? "sr-only" : ""}>User guide</span>
    </DialogTrigger>
    <DialogContent className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-2xl border-zinc-200 bg-white p-0 text-zinc-950 sm:max-w-xl">
      <div className="flex items-center gap-3 border-b border-zinc-200 px-5 py-4 pr-12">
        <Logo className="h-10 w-auto" />
        <div>
          <DialogTitle className="text-xl font-bold">User guide</DialogTitle>
          <DialogDescription className="text-zinc-600">{title}</DialogDescription>
        </div>
      </div>
      <Accordion type="multiple" defaultValue={[sections[0][0]]} className="min-h-0 overflow-y-auto overscroll-contain px-5">
        {sections.map(([name, ...steps]) => (
          <AccordionItem key={name} value={name} className="border-zinc-200">
            <AccordionTrigger className="font-semibold focus-visible:ring-inset focus-visible:ring-zinc-400">{name}</AccordionTrigger>
            <AccordionContent>
              <ol className="list-decimal space-y-2 pl-5 pr-2 leading-relaxed text-zinc-700 marker:font-semibold">
                {steps.map(step => <li key={step} className="pl-1">{step}</li>)}
              </ol>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </DialogContent>
  </Dialog>
}
