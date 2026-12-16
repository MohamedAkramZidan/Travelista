# Travelista database

The application schema lives in `migrations/` as ordered, immutable migrations.

| File | Applies | Notes |
| --- | --- | --- |
| `0001_init.sql` | users, payments, bookings, inventory | Moved unchanged from the former `init.sql` (verified byte-identical, sha256 `d3b3ee47…b2b0a1`). |

## Rules

- **Never edit an applied migration.** A file is a historical record once it has
  been applied to a database; changing it makes databases disagree silently.
- Add a new file with the next numeric prefix, for example `0002_add_x.sql`.
- Keep each file transactional: it must leave a valid schema behind, or nothing
  at all.
- Use CockroachDB-compatible SQL. Verified in this repository:
  `CREATE TYPE IF NOT EXISTS`, `STRING`, `JSONB`, partial unique indexes and
  expression indexes are all supported.
- Do not add destructive statements (`DROP TABLE`, `DROP DATABASE`, `DELETE`
  without a `WHERE`).
- Prefer `IF NOT EXISTS` so a partially applied schema can be repaired by hand
  and re-run.

## Applying

`make crdb-up` starts the local cluster and applies every file in order through
the `crdb-init` compose job. To apply them by hand:

```bash
for file in database/migrations/*.sql; do
  cockroach sql --url "$DATABASE_URL" -f "$file"
done
```

The files are idempotent where possible (`IF NOT EXISTS`, `ON CONFLICT DO
NOTHING`), so a partially applied schema can be repaired by re-running them.
