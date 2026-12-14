BEGIN;

-- Refuse to create an ambiguous one-to-one mapping before any DDL runs.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "Transaction"
        WHERE "recurringTransactionId" IS NOT NULL
        GROUP BY "recurringTransactionId", "date"::date
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot backfill recurring occurrences: duplicate schedule/date transactions exist';
    END IF;
END $$;

-- Create the occurrence table before introducing the replacement relationship.
CREATE TABLE "RecurringTransactionOccurrence" (
    "id" TEXT NOT NULL,
    "recurringTransactionId" TEXT NOT NULL,
    "occurrenceDate" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringTransactionOccurrence_pkey" PRIMARY KEY ("id")
);

-- Add the nullable replacement column before backfilling it.
ALTER TABLE "Transaction" ADD COLUMN "occurrenceId" TEXT;

-- Use a deterministic ID derived from the unique legacy schedule/date pair.
INSERT INTO "RecurringTransactionOccurrence" (
    "id", "recurringTransactionId", "occurrenceDate", "status", "createdAt", "updatedAt"
)
SELECT
    'occ_' || md5(t."recurringTransactionId" || ':' || (t."date"::date)::text),
    t."recurringTransactionId",
    t."date"::date,
    'PROCESSED',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Transaction" AS t
WHERE t."recurringTransactionId" IS NOT NULL;

UPDATE "Transaction" AS t
SET "occurrenceId" = o."id"
FROM "RecurringTransactionOccurrence" AS o
WHERE t."recurringTransactionId" = o."recurringTransactionId"
  AND t."date"::date = o."occurrenceDate"
  AND t."recurringTransactionId" IS NOT NULL;

-- These checks make the migration fail before removing the legacy relationship.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM "Transaction"
        WHERE "recurringTransactionId" IS NOT NULL AND "occurrenceId" IS NULL
    ) THEN
        RAISE EXCEPTION 'Cannot remove legacy recurringTransactionId: one or more transactions were not linked to an occurrence';
    END IF;
END $$;

CREATE UNIQUE INDEX "Transaction_occurrenceId_key" ON "Transaction"("occurrenceId");
CREATE INDEX "RecurringTransactionOccurrence_recurringTransactionId_status_idx"
    ON "RecurringTransactionOccurrence"("recurringTransactionId", "status");
CREATE INDEX "RecurringTransactionOccurrence_occurrenceDate_idx"
    ON "RecurringTransactionOccurrence"("occurrenceDate");
CREATE UNIQUE INDEX "RecurringTransactionOccurrence_recurringTransactionId_occurrenceDate_key"
    ON "RecurringTransactionOccurrence"("recurringTransactionId", "occurrenceDate");

ALTER TABLE "RecurringTransactionOccurrence"
    ADD CONSTRAINT "RecurringTransactionOccurrence_recurringTransactionId_fkey"
    FOREIGN KEY ("recurringTransactionId") REFERENCES "RecurringTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Transaction"
    ADD CONSTRAINT "Transaction_occurrenceId_fkey"
    FOREIGN KEY ("occurrenceId") REFERENCES "RecurringTransactionOccurrence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Transaction" DROP CONSTRAINT "Transaction_recurringTransactionId_fkey";
DROP INDEX "Transaction_recurringTransactionId_idx";
ALTER TABLE "Transaction" DROP COLUMN "recurringTransactionId";

COMMIT;
