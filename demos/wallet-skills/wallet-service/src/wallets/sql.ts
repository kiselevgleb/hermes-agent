const CUSTOMER_LIST_SELECT = `
SELECT p.id::text AS id,
       p.name,
       p.created_at,
       w.id::text AS wallet_id,
       w.balance::text AS balance
FROM customers p
INNER JOIN wallets w ON w.customer_id = p.id
`;

/** One query for a page of customers and their wallets. Keyset, not OFFSET. */
export const LIST_CUSTOMERS_SQL = `${CUSTOMER_LIST_SELECT}
ORDER BY p.created_at ASC, p.id ASC
LIMIT $1`;

export const LIST_CUSTOMERS_AFTER_SQL = `${CUSTOMER_LIST_SELECT}
WHERE (p.created_at, p.id) > (
  SELECT created_at, id FROM customers WHERE id = CAST($1 AS uuid)
)
ORDER BY p.created_at ASC, p.id ASC
LIMIT $2`;

/** Row lock for a money operation. The parameter is bound by the caller. */
export const LOCK_WALLET_SQL = `
SELECT id::text AS id, balance, version
FROM wallets
WHERE id = CAST($1 AS uuid)
FOR UPDATE
`;

/**
 * Hourly purchase volume for one wallet.
 * Uses transactions_wallet_id_created_at_idx. scripts/break.sh drops that index.
 */
export const RECENT_PURCHASES_SQL = `
SELECT COALESCE(SUM(amount), 0)::text AS total
FROM transactions
WHERE wallet_id = CAST($1 AS uuid)
  AND type = 'purchase'
  AND created_at > NOW() - INTERVAL '1 hour'
`;
