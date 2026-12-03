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
In-memory rate limiting requires a shared store before multi-instance scaling. Existing scheme status is a current snapshot, not historical reporting. Automatic overdue maintenance scheduling, exhaustive concurrency tests and independent security review remain release considerations. No deployment or production database migration is performed by this guide.
