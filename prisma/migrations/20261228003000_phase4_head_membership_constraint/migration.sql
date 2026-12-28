-- Enforce the one active Head Coach per team rule at the database level.
CREATE UNIQUE INDEX "team_memberships_one_active_head"
ON "team_memberships" ("teamId")
WHERE "designation" = 'HEAD_COACH' AND "status" = 'ACTIVE';
