# DRIP database design

## Connection and migrations

The Express API uses Sequelize and a PostgreSQL driver. Set either:

- `DATABASE_URL` to a PostgreSQL connection URL that enforces TLS (`sslmode=require`, `verify-ca`, or `verify-full`), or
- `DB_DIALECT=postgres` plus `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`.

The current backend keeps its existing MySQL development adapter for projects already using that database. PostgreSQL is the recommended target for new deployments. Never commit `server/.env` or put credentials in the frontend.

From PowerShell in the repository root:

```powershell
if (-not (Test-Path .\server\.env)) { Copy-Item .\server\.env.example .\server\.env }
notepad .\server\.env
npm --prefix .\server run migrate
```

The migration runner creates `schema_migrations`, applies unapplied timestamped files in order, and records each successful migration in the same transaction. The API runs pending migrations before accepting requests. Do not use `sequelize.sync({ alter: true })` in production.

`20261118000100-initial-foundation.js` establishes the authentication foundation and brings the existing Sequelize model set into sync for compatibility with the preserved API modules. `20261118000101-auth-indexes.js` adds role/location, audit, and refresh-session indexes. `20261119000102-scheme-register-indexes.js` adds indexes for scheme status, district and name filters. `20261119000103-equipment-register-indexes.js` adds scheme/name, type/condition, and equipment/service-date indexes. `20261119000104-inspection-register-indexes.js` adds inspection date/condition, checklist, and photo lookup indexes. Subsequent schema changes should be new migrations rather than edits to migrations that have already run.

## Tables

| Table | Purpose and important constraints |
|---|---|
| `roles` | Unique internal role key and description. The seed supplies the five standard roles. |
| `users` | Unique username and email; bcrypt password hash; role, optional province/district, active state, failed-login count, lock expiry, last-login time, optional TOTP secret, and timestamps. |
| `provinces` | Unique province names. |
| `districts` | Province foreign key and unique `(province_id, name)` pair. |
| `user_provinces` | Existing many-to-many assignment for users with multiple provincial scopes. Direct `users.province_id` / `district_id` fields provide the primary optional assignment. |
| `refresh_tokens` | Server-side session registry. Stores a unique SHA-256 token hash, owner, expiry and revocation state; the raw refresh token is only in an HTTP-only cookie. |
| `password_reset_tokens` | One-time reset-token SHA-256 hash, user, expiry, consumption time and timestamps. |
| `audit_logs` | Actor, entity/action, optional before/after JSON, IP address and creation time. Passwords and reset tokens are never recorded. |
| `equipment` | Scheme foreign key, equipment type/name, power source, condition, installation date and notes. |
| `equipment_services` | Equipment foreign key, service date, work description and staff member recorded by the authenticated server. |
| `inspections` | Scheme and officer foreign keys, inspection date, derived overall condition, notes, and timestamps. |
| `inspection_items` | Inspection foreign key, checklist item name, condition, and finding notes. |
| `photos` | Inspection foreign key, processed image path/type/size, original filename, and uploader foreign key. |
| `schema_migrations` | Applied migration filenames and timestamps. |

The existing operational model set also includes faults, maintenance, notifications, and related records. The Scheme Register, Equipment Register, and Inspections UIs are implemented; faults, maintenance, and reports remain future milestones.

## Session storage

There is no separate `sessions` table because DRIP does not use Express-session. Each login creates a row in `refresh_tokens`; that row is the revocable server-side session record. Access JWTs carry the corresponding session row ID, and protected requests verify that the row is still active and update its idle expiry. Refresh rotates the token in the same row. Logout, password reset, and account deactivation revoke the row, invalidating outstanding access JWTs immediately.

## Standard roles

The seed inserts these internal keys and display labels:

| Internal key | Display name |
|---|---|
| `Admin` | System Administrator |
| `Manager` | Department Manager / Director |
| `Officer` | Provincial / District Officer |
| `FieldOfficer` | Field Officer |
| `Technician` | Technician |

Role keys are used by server-side authorization. Client-side route visibility is only a usability convenience.

## Development administrator

Set `DRIP_ADMIN_USERNAME`, `DRIP_ADMIN_EMAIL`, `DRIP_ADMIN_PASSWORD`, and optionally `DRIP_ADMIN_FULL_NAME` in the current PowerShell process, then run `npm run seed`. The seed refuses to run with `NODE_ENV=production`, hashes the supplied password with bcrypt, is non-destructive, and does not print credentials. See the [README setup instructions](../README.md#migrate-and-seed).
