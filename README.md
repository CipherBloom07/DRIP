# DRIP

**Department Reporting and Irrigation Performance**  
*Every scheme. Every drop. On record.*

DRIP is a React/Vite client and Express REST API backed by a relational database. Implemented workflows include secure authentication, session management, administrator user management, the Scheme Register, equipment inventory with service history, and field inspections with checklists and site photos. Fault reporting, maintenance, and reports remain future frontend modules.

## Project layout

```text
DRIP/
├── client/                 # React, Vite, React Router and user interface
│   ├── public/drip-logo.png
│   └── src/
│       ├── components/     # Authenticated application shell
│       ├── pages/          # Login, dashboard, users, schemes, equipment and inspections
│       └── api.js          # Cookie-aware API client
├── server/                 # Express REST API and Sequelize models
│   ├── migrations/         # Versioned database changes
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── config/
│   └── test/
├── docs/                   # Database, authentication and API documentation
└── .gitignore
```

The existing `client` and `server` directories and operational code are retained. The API currently supports PostgreSQL and the existing MySQL development connection; PostgreSQL is the recommended deployment database.

## Prerequisites

- Node.js 20 LTS or later and npm.
- PostgreSQL 15+ for a new installation (or the existing MySQL development database).
- The database server must be running before the API starts.

## Install and configure (PowerShell)

Run these commands from the DRIP project directory:

```powershell
npm run install:all

if (-not (Test-Path .\server\.env)) {
    Copy-Item .\server\.env.example .\server\.env
}
notepad .\server\.env
```

For PostgreSQL, set `DB_DIALECT=postgres`, `DB_HOST=localhost`, `DB_PORT=5432`, `DB_NAME=drip_db`, `DB_USER=drip_app`, and `DB_PASSWORD` in `server\.env`. Keep the `.env` file private; it is ignored by Git. Alternatively, configure a PostgreSQL `DATABASE_URL`. Remote PostgreSQL URLs must require TLS.

Create a dedicated database role and database in pgAdmin/psql (replace the example password with a unique secret):

```sql
CREATE ROLE drip_app LOGIN PASSWORD 'replace_with_a_unique_password';
CREATE DATABASE drip_db OWNER drip_app;
```

Generate separate JWT signing secrets locally and put their values in `server\.env`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` to the two generated values. Never use development secrets in production.

## Migrate and seed

Migrations are repeatable and non-destructive; they are also applied automatically when the API starts. Apply them explicitly:

```powershell
npm --prefix .\server run migrate
```

Seed the five standard roles, sample province/district lookup entries, and a development administrator. The command refuses to run in production, does not drop tables, and never prints or stores the password. Set the development account details for the seed process only:

```powershell
$env:DRIP_ADMIN_USERNAME = "drip-admin"
$env:DRIP_ADMIN_EMAIL = "drip-admin@localhost.test"
$env:DRIP_ADMIN_FULL_NAME = "DRIP Development Administrator"
$securePassword = Read-Host "Development administrator password" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $env:DRIP_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    npm run seed
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    Remove-Item Env:\DRIP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:\DRIP_ADMIN_USERNAME, Env:\DRIP_ADMIN_EMAIL, Env:\DRIP_ADMIN_FULL_NAME -ErrorAction SilentlyContinue
}
```

Choose a password with at least eight characters, including letters and numbers. Seeding is idempotent: it will not overwrite an existing administrator’s password.

## Start the application

```powershell
npm run dev
```

- Web application: <http://localhost:5173>
- API health: <http://localhost:5000/api/health>

The Vite development server proxies `/api` requests to Express. To build only the production frontend:

```powershell
npm run build
```

## Password reset in local development

The default reset response never reveals whether an email belongs to an account. Configure SMTP for delivery in production. For local-only testing, set `RESET_TOKEN_OUTPUT=console` in `server\.env`; one-time reset links for existing active accounts are printed in the API terminal and expire after `RESET_TOKEN_TTL_MINUTES` (30 by default). Do not enable this mode in production.

## Tests

Run the backend unit and database integration tests:

```powershell
npm --prefix .\server test
```

The integration tests create uniquely named temporary database rows, exercise HTTP endpoints against the configured development database, and remove their test records afterward. They refuse to run when `NODE_ENV=production`.

Build the client:

```powershell
npm run build
```

## Further documentation

- [Database design](docs/DATABASE_DESIGN.md)
- [Authentication and authorization](docs/AUTHENTICATION.md)
- [REST API](docs/API_DOCUMENTATION.md)

## Current limitations

- Production email transport must be configured and verified before enabling password reset for real users.
- Local `.env` settings are machine-specific. The existing development environment may use MySQL; the supplied PostgreSQL configuration is the recommended new/deployment setup.
- Fault reporting, maintenance, and reports remain future frontend milestones.
