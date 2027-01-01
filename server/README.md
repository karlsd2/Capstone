# TaekFlow API foundation (Phases 1–11)

This folder contains the Phase 1–11 Express API foundation. It provides health checks, Prisma configuration, account and role persistence, Argon2id password hashing, PostgreSQL-backed Express Sessions, coach applications, teams, athlete profiles and memberships, tournament registration, competition artifacts, notifications, activity logs, and paginated list APIs.

## Run locally

1. Copy `.env.example` to `.env` and update `DATABASE_URL` and `SESSION_SECRET`.
2. Run `npm run db:generate`.
3. Run `npm run db:migrate` for a new local database.
4. Run `npm exec prisma db seed` to load the demo accounts, teams, and applications.
5. Run `npm run server:dev`.
6. Open `http://localhost:4000/api/health`.

When `DATABASE_URL` is empty, the API reports `database: "not_configured"` so the server can be checked before PostgreSQL is installed. When configured, the endpoint runs a database connectivity check.

## Phase 2 endpoints

- `POST /api/auth/register/athlete`
- `POST /api/auth/login`
- `GET /api/auth/session`
- `POST /api/auth/workspace`
- `POST /api/auth/logout`

## Phase 4 coach and team endpoints

- `GET /api/teams` and `GET /api/teams/:id` (public team directory)
- `GET /api/teams/mine` (authenticated account memberships)
- `POST /api/teams` (verified Head Coach only)
- `PATCH /api/teams/:id` (assigned Head Coach only)
- `POST /api/coach-applications` (public application submission)
- `POST /api/coach-applications/status` (public status lookup with application credentials)
- `PATCH /api/coach-applications/:id/resubmit` (correction resubmission)
- `GET /api/coach-applications` (Official/System Administrator only)
- `PATCH /api/coach-applications/:id/decision` (Official/System Administrator review)

Official approval creates a proposed team or assigns the applicant to an existing team in one transaction. The service rejects duplicate team assignments and conflicting Head Coach memberships while allowing multiple Assistant Coaches.

## Phase 5 athlete membership and roster endpoints

- `GET /api/athletes/me` (Athlete workspace profile, requests, and active memberships)
- `PATCH /api/athletes/me` (Athlete profile details)
- `GET /api/athletes/me/team-requests` (Athlete request history)
- `POST /api/teams/:id/join-requests` (Athlete submits a request to a specific team)
- `PATCH /api/athlete-team-requests/:id/withdraw` (Athlete withdraws a pending request)
- `GET /api/teams/:id/join-requests` (assigned Head Coach reviews that team's requests)
- `PATCH /api/athlete-team-requests/:id/decision` (Head Coach approves or rejects a request)
- `GET /api/teams/:id/roster` (assigned Head/Assistant Coach or team athlete reads the active roster)

Approval is transactional: it creates or reactivates one athlete membership, marks the request approved, and rejects other pending team requests for that athlete. Composite uniqueness constraints prevent duplicate memberships and duplicate requests. Assistant Coaches can view the roster but cannot approve or reject join requests.
## Phase 6 tournament registration endpoints

- `POST /api/tournaments/:id/registrations` (Head/Assistant Coach submits an active team athlete)
- `GET /api/teams/:id/registrations` (assigned Head/Assistant Coach reads that team's entries)
- `GET /api/registrations` (Official/System Administrator reads and filters entries)
- `PATCH /api/registrations/:id/remove` (Official/System Administrator removes an incorrect entry with a reason)
- `GET /api/athletes/me/registrations` (Athlete reads their submitted entries)

Phase 6 stores a tournament and division snapshot with every registration, validates active team membership, division age/gender, duplicate entries, and registration-open state, and records removal history. The tournament catalog remains the existing frontend catalog for now; moving tournament/division management into PostgreSQL is planned for a later phase.

## Phase 7 tournament catalog endpoints

- `GET /api/tournaments` and `GET /api/tournaments/:id` (public tournament catalog)
- `POST /api/tournaments` (Official/System Administrator creates a tournament and its divisions)
- `PATCH /api/tournaments/:id` (Official/System Administrator edits status, dates, registration window, and divisions)

Authenticated pages use the API catalog when available. The existing browser catalog remains a fallback for offline/demo mode. Tournament registration now checks the persisted tournament status, so closed, cancelled, completed, and upcoming tournaments cannot accept new entries.

## Phase 8 competition operations endpoints

- `GET /api/competition-artifacts` (Official/System Administrator reads persisted draw, schedule, and result snapshots)
- `PUT /api/competition-artifacts/:tournamentId/DRAW` (save division seed/form settings)
- `PUT /api/competition-artifacts/:tournamentId/SCHEDULE_DRAFT` (save a generated or edited schedule draft)
- `PUT /api/competition-artifacts/:tournamentId/SCHEDULE_PUBLICATION` (publish a schedule for guests)
- `PUT /api/competition-artifacts/:tournamentId/RESULT_BOOK` (save recorded Kyorugi/Poomsae outcomes)
- `PUT /api/competition-artifacts/:tournamentId/RESULT_PUBLICATION` (publish results and placements for guests)
- `DELETE /api/competition-artifacts/:tournamentId/:kind` (remove an unpublished draft/result snapshot)
- `PUT /api/competition-artifacts/scope/:scopeKey/RANKING_PUBLICATION` (publish season athlete/team rankings)
- `PUT /api/competition-artifacts/scope/:scopeKey/MEDAL_PUBLICATION` (publish tournament or season medal tallies)
- `PUT /api/competition-artifacts/scope/:scopeKey/REPORT_PUBLICATION` (publish a filtered report snapshot)
- `GET /api/public/competition-artifacts` (public published schedules, results, rankings, and medal tallies only)
- `GET /api/competition-artifacts/:tournamentId` (published artifacts for one tournament)

The API stores the existing frontend domain objects as JSON snapshots. This keeps the current bracket generation, schedule validation, scoring, ranking, medal, and report calculations shared by the UI while making official publications durable. Drafts, draw settings, unpublished result books, and report snapshots remain restricted to Official/System Administrator workspaces. The frontend hydrates local storage from the API when authenticated or visiting the public site and falls back to the browser preview when the API is unavailable.

## Phase 10 notifications and audit endpoints

- `GET /api/notifications` and `GET /api/notifications?unreadOnly=true` (current signed-in account)
- `PATCH /api/notifications/:id/read` (mark one notification read)
- `POST /api/notifications/read-all` (mark all current-account notifications read)
- `GET /api/activity-logs` (System Administrator or Tournament Official; supports `category`, `query`, and `limit`)

Notification ownership is enforced by the authenticated session. Activity records capture authentication, coach verification, and competition publication changes without storing passwords or uploaded documents. The administration activity page uses the API records when an administrator session is available and retains its browser-preview fallback for offline demonstrations.

## Phase 11 pagination and server-side filtering

Paginated list endpoints accept `page` and `pageSize` query parameters. Supported page sizes are `10`, `20`, and `50`; invalid or missing values use page 1 and 20 records. Responses preserve the existing array property and add a `pagination` object containing `page`, `pageSize`, `total`, `totalPages`, `hasPrevious`, and `hasNext`.

Pagination is available on `GET /api/teams`, `GET /api/tournaments`, `GET /api/coach-applications`, all registration list endpoints, `GET /api/notifications`, and `GET /api/activity-logs`. Teams, tournaments, coach applications, and registrations also support server-side search/status filters where applicable. Queries use database `count`, `skip`, and `take` operations so the API does not load the complete collection before slicing it.
