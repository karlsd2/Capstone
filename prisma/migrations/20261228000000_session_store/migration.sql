-- The Express session store creates this table through connect-pg-simple.
-- It already exists in development databases; this migration records its
-- shape so Prisma migration history remains aware of the table.
CREATE TABLE "session" (
    "sid" VARCHAR NOT NULL,
    "sess" JSON NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);

CREATE INDEX "IDX_session_expire" ON "session"("expire");
