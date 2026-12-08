# DRIP Database Integrity Report

## Method

Executed `npm --prefix server run check:integrity` against the configured operational database in read/validation mode.

## Results

| Check | Violations |
|---|---:|
| Pending migrations | 0 |
| Orphan scheme district | 0 |
| Orphan equipment scheme | 0 |
| Fault/equipment scheme mismatch | 0 |
| Invalid measured areas | 0 |
| Invalid/incomplete coordinates | 0 |
| Duplicate scheme names within district | 0 |
| Orphan inspection scheme | 0 |
| Fault/inspection mismatch | 0 |
| Invalid user jurisdiction | 0 |
| Invalid evidence parent | 0 |

**Overall:** `DATABASE_INTEGRITY: PASS`

## Isolation

The operational dialect is MySQL. No dedicated `drip_test_*` database or disposable credentials were provided. `test:isolated` was attempted and correctly stopped because `DRIP_TEST_DATABASE_CONFIRM=DISPOSABLE` was absent.

## Data safety

- No migration or write operation was applied.
- No operational record was modified.
- No backup was necessary because no database/schema change was performed.
- Before future database changes, take and verify a consistent database backup and evidence-file backup.
