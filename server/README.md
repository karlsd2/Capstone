# TaekFlow API foundation

This folder contains the Phase 1 and Phase 2 Express API foundation. It provides a health endpoint, Prisma configuration, account and role persistence, Argon2id password hashing, and PostgreSQL-backed Express Sessions. Competition domain models and business endpoints will be added in later phases.

## Run locally

1. Copy `.env.example` to `.env` and update `DATABASE_URL` and `SESSION_SECRET`.
2. Run `npm run db:generate`.
3. Run `npm run db:migrate -- --name phase2_accounts` for a new local database.
4. Run `npm run server:dev`.
5. Open `http://localhost:4000/api/health`.

When `DATABASE_URL` is empty, the API reports `database: "not_configured"` so the server can be checked before PostgreSQL is installed. When configured, the endpoint runs a database connectivity check.

## Phase 2 endpoints

- `POST /api/auth/register/athlete`
- `POST /api/auth/login`
- `GET /api/auth/session`
- `POST /api/auth/workspace`
- `POST /api/auth/logout`
