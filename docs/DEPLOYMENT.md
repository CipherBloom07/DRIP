# DRIP production release guide

## Release gates
Use a dedicated staging database and a backup of the existing production database before any migrations. Do not run the development seed or integration tests against production records. Validate the full application, including authentication, role restrictions, operational workflows, PDF/Excel downloads, photo access and simultaneous writes. Review dependency audit findings before release.

## Build
Use Node.js 22 and the committed lockfiles. Run npm ci in the repository root, client and server. Run npm run build from the root. Run the database-independent tests from server:
node --test test/security.test.js test/operational-permissions.test.js test/production-config.test.js

## Production configuration
Set NODE_ENV=production, CLIENT_URL to the actual public HTTPS origin without a trailing slash, PORT to the platform port, TRUST_PROXY=1 only for a single trusted reverse proxy with direct access blocked (otherwise 0). Set distinct random JWT secrets of at least 32 characters, database credentials, SMTP_HOST and SMTP_FROM plus SMTP credentials as required. Use a dedicated database account and TLS for remote connections. UPLOAD_DIR must point to persistent backed-up storage. Store secrets outside Git. Do not publish Admin123 or local certificates. Existing active administrators must have unique strong passwords before production startup; provision the first authorized admin in a controlled maintenance environment with a strong password before switching to production.

## Release
Apply versioned migrations once in a maintenance window: npm --prefix server run migrate (from the root; supply production configuration). Start one instance with npm start; the Express server serves client/dist and the API. Put it behind the organization's trusted HTTPS reverse proxy. Keep the backend inaccessible directly when trusting the proxy. Confirm /api/health, /login, deep links and authentication. Preserve the previous release and database backup. Restore from backup only with authorization. Do not roll back database changes blindly.

## Remaining release considerations
In-memory rate limiting requires a shared store before multi-instance scaling. Existing scheme status is a current snapshot, not historical reporting. Overdue maintenance monitoring runs at startup and hourly in production unless MAINTENANCE_MONITOR=false. Exhaustive concurrency tests and independent security review remain release considerations. No deployment or production database migration is performed by this guide.

## Isolated integration tests
Create an empty local database named drip_test_<suffix> and a dedicated database account restricted to that database. Set DRIP_TEST_DATABASE_CONFIRM=DISPOSABLE, DRIP_TEST_DB_DIALECT=mysql or postgres, DRIP_TEST_DB_NAME, DRIP_TEST_DB_USER, DRIP_TEST_DB_PASSWORD and optionally DRIP_TEST_DB_PORT. Run npm --prefix server run test:isolated. The runner overrides database configuration and executes the seed and integration tests sequentially. Never grant the test account access to departmental databases. Run npm --prefix server run test:unit for database-independent tests.


## Stage 8 release procedure (December 2026)
1. Record the exact release commit and preserve the previous application release.
2. Run npm ci separately in root, client and server; run npm run build and npm --prefix server run test:unit. Run integration tests against a dedicated disposable database only.
3. Obtain an authorized maintenance window. Stop all writers and monitors before taking a consistent database backup and copying the evidence directory. Protect the backup with restricted access and encryption. Record database engine/version and backup time, and verify checksums.
4. Restore the backup into an isolated staging environment; verify record counts, evidence retrieval and representative business workflows. Do not restore over live data for testing.
5. Set production environment variables securely on the approved server. Use an actual HTTPS CLIENT_URL, unique secrets, SMTP configuration and an absolute persistent UPLOAD_DIR. Use BIND_HOST=127.0.0.1 for a reverse proxy on the same host. If using a separate proxy/container network, choose an appropriate private bind address and enforce firewall restrictions. Do not expose the database port publicly.
6. Apply migrations once using the authorized migration account. Production startup rejects missing or unexpected migration records. Run npm --prefix server run check:integrity. Stop if either command fails. MySQL DDL can commit implicitly; do not assume a failed migration was rolled back.
7. Start a single application instance under an approved service manager. Validate HTTPS, /api/health, login, scoped access, inspection and repair evidence, PDF/XLSX export and notification monitoring. Confirm administrator credential rotation and agree on MFA enforcement before go-live.
8. Retain a rollback plan: restore the previous code only if compatible with the migrated schema; otherwise obtain authorization for coordinated database/evidence recovery. Restoration can lose changes since the backup, so preserve intervening records and assess impact.
9. Record test evidence and obtain departmental release approval. Deployment is not considered complete merely because the application builds.

The application currently uses in-memory rate limits and hourly in-process jobs. Run one instance until a shared rate-limit store and distributed job coordination have been validated. The existing scheduled-report monitor generates the latest completed period, not an exhaustive backlog. Formal independent security assessment, dependency review, production TLS and tested recovery remain release gates.
