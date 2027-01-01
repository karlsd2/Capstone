-- Phase 10: durable notifications and auditable activity history
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "message" VARCHAR(2000) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "link" VARCHAR(180),
    "metadata" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "activity_logs" (
    "id" TEXT NOT NULL,
    "actorAccountId" TEXT,
    "actorName" VARCHAR(100) NOT NULL,
    "action" VARCHAR(160) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "targetType" VARCHAR(50),
    "targetId" TEXT,
    "targetLabel" VARCHAR(180),
    "details" VARCHAR(2000),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "notifications_accountId_readAt_createdAt_idx" ON "notifications"("accountId", "readAt", "createdAt");
CREATE INDEX "activity_logs_category_createdAt_idx" ON "activity_logs"("category", "createdAt");
CREATE INDEX "activity_logs_actorAccountId_createdAt_idx" ON "activity_logs"("actorAccountId", "createdAt");
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actorAccountId_fkey" FOREIGN KEY ("actorAccountId") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
