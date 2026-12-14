-- Replays written while the constraint was missing left duplicate (wallet_id, external_id) rows.
-- ADD CONSTRAINT would fail on them and stop the service at `prisma migrate deploy`, so the
-- later copies get a suffix first. The rows stay: the ledger is append-only and the money was
-- credited. Correcting those balances is separate work.
UPDATE "transactions" AS t
SET "external_id" = t."external_id" || '#dup-' || d.rn
FROM (
  SELECT "id",
         row_number() OVER (PARTITION BY "wallet_id", "external_id" ORDER BY "created_at", "id") - 1 AS rn
  FROM "transactions"
) AS d
WHERE t."id" = d."id" AND d.rn > 0;

ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_wallet_external_id_unique" UNIQUE ("wallet_id", "external_id");
