-- Cashbacks are written once per merchant order; the per-row uniqueness check on
-- (wallet_id, external_id) costs an index update on every insert.
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_wallet_external_id_unique";
